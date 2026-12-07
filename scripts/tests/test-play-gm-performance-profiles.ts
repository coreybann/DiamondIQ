import assert from "node:assert/strict";
import {
  LEAGUE_AVERAGE_RATES,
  buildPerformanceProfile,
  validateOutcomeRates,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

validateOutcomeRates({ ...LEAGUE_AVERAGE_RATES });
console.log("League baseline probabilities valid: PASS");

const counts = {
  plateAppearances: 600,
  strikeouts: 120,
  walks: 60,
  hitByPitch: 6,
  hits: 160,
  doubles: 30,
  triples: 5,
  homeRuns: 35,
};

const observed = buildPerformanceProfile(
  100, counts, 0
);

assert.equal(observed.source, "observed");
assert.equal(observed.rates.single, 90 / 600);
assert.equal(observed.rates["home-run"], 35 / 600);
assert.equal(observed.rates.strikeout, 120 / 600);
console.log("Observed player probabilities correct: PASS");

const regressed = buildPerformanceProfile(
  100, counts
);

assert.equal(regressed.source, "regressed");

assert.ok(
  regressed.rates["home-run"] <
  observed.rates["home-run"]
);

assert.ok(
  regressed.rates["home-run"] >
  LEAGUE_AVERAGE_RATES["home-run"]
);

console.log("Player rates regress toward league average: PASS");

const small = buildPerformanceProfile(101, {
  plateAppearances: 1,
  strikeouts: 0,
  walks: 0,
  hitByPitch: 0,
  hits: 1,
  doubles: 0,
  triples: 0,
  homeRuns: 1,
});

assert.ok(small.rates["home-run"] < 0.05);
console.log("Small-sample performance stabilized: PASS");

const fallback = buildPerformanceProfile(102, null);

assert.equal(fallback.source, "league-average");
assert.deepEqual(fallback.rates, LEAGUE_AVERAGE_RATES);
console.log("Missing performance data handled: PASS");

validateOutcomeRates(observed.rates);
validateOutcomeRates(regressed.rates);
validateOutcomeRates(small.rates);
validateOutcomeRates(fallback.rates);
console.log("All profile probabilities normalized: PASS");

assert.throws(() =>
  buildPerformanceProfile(100, {
    ...counts,
    homeRuns: 200,
  })
);

assert.throws(() =>
  buildPerformanceProfile(100, {
    ...counts,
    strikeouts: 700,
  })
);

console.log("Inconsistent statistics rejected: PASS");

assert.throws(() =>
  buildPerformanceProfile(-1, counts)
);

assert.throws(() =>
  buildPerformanceProfile(100, counts, -1)
);

assert.throws(() =>
  buildPerformanceProfile(100, {
    ...counts,
    hits: NaN,
  })
);

console.log("Invalid performance inputs rejected: PASS");

console.log("ALL 8 PERFORMANCE PROFILE CHECKS PASSED");
