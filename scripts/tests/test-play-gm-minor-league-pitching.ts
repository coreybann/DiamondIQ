import assert from "node:assert/strict";

import {
  createEmptyMinorLeaguePitchingStats,
  simulateMinorLeaguePitching,
  accumulateMinorLeaguePitchingStats,
  calculateMinorLeaguePitchingRates,
} from "../../src/lib/play-gm/simulateMinorLeaguePitching";

const projection = {
  strikeoutsPerNine: 9.2,
  walksPerNine: 3.1,
  hitsPerNine: 8.4,
  homeRunsPerNine: 0.9,
  earnedRunAverage: 3.85,
};

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const first = simulateMinorLeaguePitching(
  projection, 18, true, "starter:101"
);

assert.equal(first.games, 1);
assert.equal(first.gamesStarted, 1);
pass("Starting pitcher appearance recorded");

assert.equal(first.outsRecorded, 18);
pass("Assigned pitching workload preserved");

assert.equal(
  calculateMinorLeaguePitchingRates(first).inningsPitched,
  "6.0"
);
pass("Innings pitched calculated correctly");

const relief = simulateMinorLeaguePitching(
  projection, 4, false, "reliever:102"
);

assert.equal(relief.games, 1);
assert.equal(relief.gamesStarted, 0);
pass("Relief appearance recorded");

assert.equal(
  calculateMinorLeaguePitchingRates(relief).inningsPitched,
  "1.1"
);
pass("Partial innings formatted correctly");

assert.deepEqual(
  first,
  simulateMinorLeaguePitching(
    projection, 18, true, "starter:101"
  )
);
pass("Deterministic pitching simulation");

assert.deepEqual(
  simulateMinorLeaguePitching(
    projection, 0, false, "rest"
  ),
  createEmptyMinorLeaguePitchingStats()
);
pass("Zero workload produces no statistics");

const snapshot = structuredClone(projection);

let total =
  createEmptyMinorLeaguePitchingStats();

const outcomes = new Set<string>();

for (let i = 0; i < 2000; i++) {
  const daily = simulateMinorLeaguePitching(
    projection, 15, true, "pitching:" + i
  );

  outcomes.add(JSON.stringify(daily));

  assert.ok(
    daily.strikeouts <= daily.outsRecorded
  );

  assert.ok(
    daily.homeRunsAllowed <= daily.hitsAllowed
  );

  assert.ok(
    daily.earnedRuns <= daily.runsAllowed
  );

  assert.ok(
    daily.runsAllowed >= daily.homeRunsAllowed
  );

  assert.equal(
    daily.battersFaced,
    daily.outsRecorded +
    daily.hitsAllowed +
    daily.walksAllowed +
    daily.hitBatters
  );

  assert.ok(
    Object.values(daily).every(
      value =>
        Number.isSafeInteger(value) &&
        value >= 0
    )
  );

  total = accumulateMinorLeaguePitchingStats(
    total, daily
  );
}

pass("Strikeout accounting");
pass("Home run accounting");
pass("Earned and total run accounting");
pass("Batters faced accounting");
pass("Nonnegative integer statistics");

assert.ok(outcomes.size > 100);
pass("Natural pitching performance variation");

assert.equal(total.games, 2000);
assert.equal(total.gamesStarted, 2000);
assert.equal(total.outsRecorded, 30000);
pass("Multi-day pitching accumulation");

const rates =
  calculateMinorLeaguePitchingRates(total);

assert.ok(
  Math.abs(
    rates.strikeoutsPerNine! -
    projection.strikeoutsPerNine
  ) < 0.4
);
pass("Long-run strikeout rate matches projection");

assert.ok(
  Math.abs(
    rates.walksPerNine! -
    projection.walksPerNine
  ) < 0.3
);
pass("Long-run walk rate matches projection");

assert.ok(
  Math.abs(
    rates.hitsPerNine! -
    projection.hitsPerNine
  ) < 0.4
);
pass("Long-run hit rate matches projection");

assert.ok(
  Math.abs(
    rates.homeRunsPerNine! -
    projection.homeRunsPerNine
  ) < 0.2
);
pass("Long-run home run rate matches projection");

assert.ok(
  Math.abs(
    rates.era! -
    projection.earnedRunAverage
  ) < 0.4
);
pass("Long-run ERA matches projection");

assert.equal(
  rates.whip,
  (total.walksAllowed + total.hitsAllowed) *
    3 / total.outsRecorded
);
pass("WHIP calculated correctly");

assert.equal(
  rates.strikeoutRate,
  total.strikeouts / total.battersFaced
);

assert.equal(
  rates.walkRate,
  total.walksAllowed / total.battersFaced
);
pass("Strikeout and walk percentages");

const emptyRates =
  calculateMinorLeaguePitchingRates(
    createEmptyMinorLeaguePitchingStats()
  );

assert.equal(emptyRates.inningsPitched, "0.0");
assert.equal(emptyRates.era, null);
assert.equal(emptyRates.whip, null);
assert.equal(emptyRates.strikeoutRate, null);
pass("Undefined rates handled safely");

for (const outs of [-1, 1.5, NaN, Infinity, 28]) {
  assert.throws(() =>
    simulateMinorLeaguePitching(
      projection, outs, true, "invalid"
    )
  );
}
pass("Invalid workloads rejected");

for (const value of [-1, NaN, Infinity, 51]) {
  assert.throws(() =>
    simulateMinorLeaguePitching(
      { ...projection, walksPerNine: value },
      15, true, "invalid"
    )
  );
}
pass("Invalid projections rejected");

assert.throws(() =>
  simulateMinorLeaguePitching(
    { ...projection, strikeoutsPerNine: 28 },
    15, true, "invalid"
  )
);

assert.throws(() =>
  simulateMinorLeaguePitching(
    { ...projection, homeRunsPerNine: 10 },
    15, true, "invalid"
  )
);
pass("Impossible pitching distributions rejected");

const original = structuredClone(first);

accumulateMinorLeaguePitchingStats(first, relief);

assert.deepEqual(first, original);
assert.deepEqual(projection, snapshot);
pass("Input data remains unchanged");

console.log();
console.log("SIMULATED SAMPLE:");
console.log("IP:", rates.inningsPitched);
console.log("ERA:", rates.era!.toFixed(2));
console.log("WHIP:", rates.whip!.toFixed(2));
console.log("K/9:", rates.strikeoutsPerNine!.toFixed(2));
console.log("BB/9:", rates.walksPerNine!.toFixed(2));
console.log("H/9:", rates.hitsPerNine!.toFixed(2));
console.log("HR/9:", rates.homeRunsPerNine!.toFixed(2));

console.log();
console.log("TESTS PASSED: " + passed + "/26");
console.log("MINOR LEAGUE PITCHING SIMULATION: PASS");
