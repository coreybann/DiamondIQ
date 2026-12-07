import assert from "node:assert/strict";

import {
  adjustPerformanceForFatigue,
  calculateFatiguePerformancePenalty,
} from "../../src/lib/play-gm/adjustPerformanceForFatigue";

import {
  buildPerformanceProfile,
  validateOutcomeRates,
  type GMPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

function pass(message: string) {
  console.log(message + ": PASS");
}

const profile = buildPerformanceProfile(1, null);
const original = structuredClone(profile);

assert.equal(
  calculateFatiguePerformancePenalty(0),
  0
);

assert.equal(
  calculateFatiguePerformancePenalty(20),
  0
);

pass("Fresh players receive no performance penalty");

assert.equal(
  adjustPerformanceForFatigue(
    profile, 10, "hitter"
  ),
  profile
);

pass("Low fatigue preserves original performance");

const moderate =
  calculateFatiguePerformancePenalty(50);

const high =
  calculateFatiguePerformancePenalty(80);

const maximum =
  calculateFatiguePerformancePenalty(100);

assert.ok(moderate > 0);
assert.ok(high > moderate);
assert.ok(maximum > high);
assert.equal(maximum, 0.25);

pass("Performance penalty increases with fatigue");

const tiredHitter =
  adjustPerformanceForFatigue(
    profile, 80, "hitter"
  );

assert.ok(
  tiredHitter.rates.strikeout >
  profile.rates.strikeout
);

pass("Fatigued hitters strike out more frequently");

assert.ok(
  tiredHitter.rates["home-run"] <
  profile.rates["home-run"]
);

assert.ok(
  tiredHitter.rates.double <
  profile.rates.double
);

pass("Fatigued hitters lose power production");

assert.ok(
  tiredHitter.rates.walk <
  profile.rates.walk
);

pass("Fatigued hitters draw fewer walks");

function expectedProduction(
  player: GMPerformanceProfile
): number {
  const r = player.rates;

  return (
    r.walk * 0.69 +
    r["hit-by-pitch"] * 0.72 +
    r.single * 0.88 +
    r.double * 1.25 +
    r.triple * 1.58 +
    r["home-run"] * 2.01
  );
}

assert.ok(
  expectedProduction(tiredHitter) <
  expectedProduction(profile)
);

pass("Overall hitter production decreases");

const tiredPitcher =
  adjustPerformanceForFatigue(
    profile, 80, "pitcher"
  );

assert.ok(
  tiredPitcher.rates.strikeout <
  profile.rates.strikeout
);

pass("Fatigued pitchers generate fewer strikeouts");

assert.ok(
  tiredPitcher.rates.walk >
  profile.rates.walk
);

pass("Fatigued pitchers allow more walks");

assert.ok(
  tiredPitcher.rates["home-run"] >
  profile.rates["home-run"]
);

pass("Fatigued pitchers allow more home runs");

assert.ok(
  expectedProduction(tiredPitcher) >
  expectedProduction(profile)
);

pass("Overall pitcher production allowed increases");

for (let fatigue = 0; fatigue <= 100; fatigue++) {
  for (const role of ["hitter", "pitcher"] as const) {
    const adjusted =
      adjustPerformanceForFatigue(
        profile, fatigue, role
      );

    validateOutcomeRates(adjusted.rates);

    const sum = Object.values(
      adjusted.rates
    ).reduce((a, b) => a + b, 0);

    assert.ok(Math.abs(sum - 1) < 0.000001);

    assert.ok(
      Object.values(adjusted.rates).every(
        value => value >= 0 && value <= 1
      )
    );
  }
}

pass("All 202 fatigue and role combinations produce valid probabilities");

assert.ok(
  expectedProduction(
    adjustPerformanceForFatigue(
      profile, 100, "hitter"
    )
  ) <
  expectedProduction(
    adjustPerformanceForFatigue(
      profile, 50, "hitter"
    )
  )
);

pass("Severe fatigue has greater offensive impact");

assert.equal(
  tiredHitter.playerId,
  profile.playerId
);

assert.equal(
  tiredHitter.sampleSize,
  profile.sampleSize
);

assert.equal(
  tiredHitter.source,
  profile.source
);

pass("Player identity and profile metadata preserved");

for (const invalid of [-1, 101, NaN, Infinity]) {
  assert.throws(() =>
    adjustPerformanceForFatigue(
      profile, invalid, "hitter"
    )
  );
}

pass("Invalid fatigue values rejected");

assert.deepEqual(profile, original);

pass("Original performance profile unchanged");

console.log(
  "Baseline expected production:",
  expectedProduction(profile).toFixed(3)
);

console.log(
  "Hitter production at 80 fatigue:",
  expectedProduction(tiredHitter).toFixed(3)
);

console.log(
  "Pitcher production allowed at 80 fatigue:",
  expectedProduction(tiredPitcher).toFixed(3)
);

console.log("ALL 16 FATIGUE PERFORMANCE CHECKS PASSED");
