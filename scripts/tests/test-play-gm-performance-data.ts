import assert from "node:assert/strict";

import {
  loadSimulationPerformanceProfiles,
  getSimulationPerformanceProfile,
  parsePerformanceCounts,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  validateOutcomeRates,
  LEAGUE_AVERAGE_RATES,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

async function main() {
  const profiles =
    await loadSimulationPerformanceProfiles(2026);

  assert.equal(profiles.sourceSeason, 2026);

  console.log("2026 MLB performance data loaded: PASS");
  console.log("Hitter profiles:", profiles.hitting.size);
  console.log("Pitcher profiles:", profiles.pitching.size);

  assert.ok(profiles.hitting.size >= 500);
  assert.ok(profiles.pitching.size >= 500);

  console.log("League-wide player coverage: PASS");

  for (const group of [
    profiles.hitting,
    profiles.pitching,
  ]) {
    for (const [playerId, profile] of group) {
      assert.equal(profile.playerId, playerId);
      validateOutcomeRates(profile.rates);
    }
  }

  console.log("All player probabilities validated: PASS");

  const judge = profiles.hitting.get(592450);

  assert.ok(judge);
  assert.ok(judge.sampleSize > 0);

  console.log("Aaron Judge profile: PASS");
  console.log("Judge plate appearances:", judge.sampleSize);
  console.log(
    "Judge HR probability:",
    (judge.rates["home-run"] * 100).toFixed(2) + "%"
  );
  console.log(
    "Judge BB probability:",
    (judge.rates.walk * 100).toFixed(2) + "%"
  );

  const skenes = profiles.pitching.get(694973);

  assert.ok(skenes);
  assert.ok(skenes.sampleSize > 0);

  console.log("Paul Skenes profile: PASS");
  console.log("Skenes batters faced:", skenes.sampleSize);
  console.log(
    "Skenes K probability:",
    (skenes.rates.strikeout * 100).toFixed(2) + "%"
  );
  console.log(
    "Skenes HR allowed probability:",
    (skenes.rates["home-run"] * 100).toFixed(2) + "%"
  );

  assert.equal(
    getSimulationPerformanceProfile(
      profiles, 592450, "hitting"
    ),
    judge
  );

  console.log("Individual profile retrieval: PASS");

  const fallback = getSimulationPerformanceProfile(
    profiles, 999999999, "hitting"
  );

  assert.equal(fallback.source, "league-average");
  assert.deepEqual(
    fallback.rates,
    LEAGUE_AVERAGE_RATES
  );

  console.log("Missing player fallback: PASS");

  assert.throws(() =>
    parsePerformanceCounts({}, "hitting")
  );

  assert.throws(() =>
    parsePerformanceCounts({}, "pitching")
  );

  console.log("Incomplete source statistics rejected: PASS");

  console.log("ALL 8 PERFORMANCE DATA CHECKS PASSED");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
