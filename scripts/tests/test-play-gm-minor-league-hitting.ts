import assert from "node:assert/strict";

import {
  createMinorLeagueRandom,
  createEmptyMinorLeagueBattingStats,
  simulateMinorLeagueHitting,
  accumulateMinorLeagueBattingStats,
  calculateMinorLeagueBattingRates,
} from "../../src/lib/play-gm/simulateMinorLeagueHitting";

const projection = {
  battingAverage: 0.270,
  walkRate: 0.090,
  strikeoutRate: 0.220,
  homeRunRate: 0.030,
  doubleRate: 0.045,
  tripleRate: 0.005,
  stolenBaseRate: 0.050,
};

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const first = simulateMinorLeagueHitting(
  projection, 4, "franchise:101:2027-04-09"
);

assert.equal(first.games, 1);
pass("Daily game recorded");

assert.equal(first.plateAppearances, 4);
pass("Assigned plate appearances preserved");

assert.deepEqual(
  first,
  simulateMinorLeagueHitting(
    projection, 4, "franchise:101:2027-04-09"
  )
);
pass("Deterministic daily simulation");

assert.deepEqual(
  simulateMinorLeagueHitting(projection, 0, "rest"),
  createEmptyMinorLeagueBattingStats()
);
pass("Zero playing time produces no statistics");

const rng = createMinorLeagueRandom("test");

for (let i = 0; i < 1000; i++) {
  const value = rng();
  assert.ok(value >= 0 && value < 1);
}
pass("Random values remain within valid bounds");

const snapshot = structuredClone(projection);

let total = createEmptyMinorLeagueBattingStats();

const outcomes = new Set<string>();

for (let i = 0; i < 2000; i++) {
  const daily = simulateMinorLeagueHitting(
    projection, 4, "daily:" + i
  );

  outcomes.add(JSON.stringify(daily));

  assert.equal(
    daily.plateAppearances,
    daily.atBats +
    daily.walks +
    daily.hitByPitch +
    daily.sacrificeFlies
  );

  assert.ok(daily.hits <= daily.atBats);

  assert.ok(
    daily.strikeouts + daily.hits <= daily.atBats
  );

  assert.ok(
    daily.doubles +
    daily.triples +
    daily.homeRuns <= daily.hits
  );

  assert.equal(
    daily.totalBases,
    daily.hits +
    daily.doubles +
    daily.triples * 2 +
    daily.homeRuns * 3
  );

  assert.ok(daily.runs >= daily.homeRuns);
  assert.ok(daily.runsBattedIn >= daily.homeRuns);

  assert.ok(
    Object.values(daily).every(
      value =>
        Number.isSafeInteger(value) && value >= 0
    )
  );

  total = accumulateMinorLeagueBattingStats(
    total, daily
  );
}

pass("Plate appearance accounting");
pass("Hit and strikeout accounting");
pass("Extra-base hit accounting");
pass("Total bases accounting");
pass("Run and RBI accounting");
pass("Nonnegative integer statistics");

assert.ok(outcomes.size > 20);
pass("Natural performance variation");

assert.equal(total.games, 2000);
assert.equal(total.plateAppearances, 8000);
pass("Multi-day statistical accumulation");

const rates = calculateMinorLeagueBattingRates(total);

assert.ok(
  Math.abs(rates.avg! - projection.battingAverage) < 0.035
);
pass("Long-run batting average matches projection");

assert.ok(
  Math.abs(rates.walkRate! - projection.walkRate) < 0.025
);
pass("Long-run walk rate matches projection");

assert.ok(
  Math.abs(rates.strikeoutRate! - projection.strikeoutRate) < 0.035
);
pass("Long-run strikeout rate matches projection");

assert.ok(
  Math.abs(
    total.homeRuns / total.atBats -
    projection.homeRunRate
  ) < 0.015
);
pass("Long-run home run rate matches projection");

assert.equal(rates.ops, rates.obp! + rates.slg!);
assert.equal(rates.iso, rates.slg! - rates.avg!);
pass("Advanced batting rate calculations");

const emptyRates = calculateMinorLeagueBattingRates(
  createEmptyMinorLeagueBattingStats()
);

assert.ok(
  Object.values(emptyRates).every(value => value === null)
);
pass("Undefined rates handled without division by zero");

for (const pa of [-1, 1.5, NaN, Infinity, 13]) {
  assert.throws(() =>
    simulateMinorLeagueHitting(projection, pa, "invalid")
  );
}
pass("Invalid playing time rejected");

for (const walkRate of [-0.1, NaN, Infinity, 1.1]) {
  assert.throws(() =>
    simulateMinorLeagueHitting(
      { ...projection, walkRate },
      4,
      "invalid"
    )
  );
}
pass("Invalid projection rates rejected");

assert.throws(() =>
  simulateMinorLeagueHitting(
    { ...projection, homeRunRate: 0.9 },
    4,
    "invalid"
  )
);
pass("Impossible hit distribution rejected");

assert.throws(() =>
  simulateMinorLeagueHitting(
    { ...projection, strikeoutRate: 0.99 },
    4,
    "invalid"
  )
);
pass("Impossible plate appearance distribution rejected");

const original = structuredClone(first);

accumulateMinorLeagueBattingStats(first, first);

assert.deepEqual(first, original);
assert.deepEqual(projection, snapshot);
pass("Input data remains unchanged");

console.log();
console.log("SIMULATED SAMPLE:");
console.log("PA:", total.plateAppearances);
console.log("AVG:", rates.avg!.toFixed(3));
console.log("OBP:", rates.obp!.toFixed(3));
console.log("SLG:", rates.slg!.toFixed(3));
console.log("OPS:", rates.ops!.toFixed(3));
console.log("BB%:", (rates.walkRate! * 100).toFixed(1));
console.log("K%:", (rates.strikeoutRate! * 100).toFixed(1));

console.log();
console.log("TESTS PASSED: " + passed + "/24");
console.log("MINOR LEAGUE HITTING SIMULATION: PASS");
