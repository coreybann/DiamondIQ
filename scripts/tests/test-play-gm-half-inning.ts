import assert from "node:assert/strict";

import {
  simulateHalfInning,
} from "../../src/lib/play-gm/simulateHalfInning";

import {
  buildPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

function pass(label: string) {
  console.log(label + ": PASS");
}

const lineup = Array.from(
  { length: 9 },
  (_, index) => buildPerformanceProfile(index + 1, null)
);

const pitcher = buildPerformanceProfile(100, null);

const original = structuredClone(lineup);

const scoreless = simulateHalfInning(
  lineup, pitcher, 0, () => 0
);

assert.equal(scoreless.outs, 3);
assert.equal(scoreless.runs, 0);
assert.equal(scoreless.strikeouts, 3);
assert.equal(scoreless.plateAppearances, 3);

pass("Three strikeouts complete half-inning");

assert.equal(scoreless.nextBatterIndex, 3);

pass("Batting order carries into next inning");

const wrapped = simulateHalfInning(
  lineup, pitcher, 8, () => 0
);

assert.deepEqual(
  wrapped.events.map(event => event.batterId),
  [9, 1, 2]
);

assert.equal(wrapped.nextBatterIndex, 2);

pass("Batting order wraps correctly");

const draws = [0.52, 0, 0, 0];
let index = 0;

const homer = simulateHalfInning(
  lineup,
  pitcher,
  0,
  () => draws[index++]
);

assert.equal(homer.runs, 1);
assert.equal(homer.hits, 1);
assert.equal(homer.plateAppearances, 4);

pass("Home run and scoring recorded");

assert.deepEqual(
  homer.events[0].scoringPlayerIds,
  [1]
);

pass("Scoring player identified");

const automaticRunner = simulateHalfInning(
  lineup,
  pitcher,
  0,
  () => 0,
  { automaticRunnerId: 9 }
);

assert.deepEqual(
  automaticRunner.events[0].basesBefore,
  [null, 9, null]
);

assert.equal(automaticRunner.runnersLeftOnBase, 1);

pass("Extra-inning automatic runner supported");

const walkOff = simulateHalfInning(
  lineup,
  pitcher,
  0,
  () => 0.52,
  { runsNeededToWin: 1 }
);

assert.equal(walkOff.walkOff, true);
assert.equal(walkOff.runs, 1);
assert.equal(walkOff.plateAppearances, 1);

pass("Walk-off ends half-inning immediately");

const walkOffHomer = simulateHalfInning(
  lineup,
  pitcher,
  0,
  () => 0.52,
  {
    automaticRunnerId: 9,
    runsNeededToWin: 1,
  }
);

assert.equal(walkOffHomer.runs, 2);

pass("Walk-off home run counts all scoring runners");

const first = simulateHalfInning(
  lineup,
  pitcher,
  0,
  createSimulationRandom("inning-test")
);

const second = simulateHalfInning(
  lineup,
  pitcher,
  0,
  createSimulationRandom("inning-test")
);

assert.deepEqual(first, second);

pass("Half-inning results reproducible");

const random = createSimulationRandom(
  "inning-distribution"
);

let totalRuns = 0;

for (let i = 0; i < 10000; i++) {
  const result = simulateHalfInning(
    lineup, pitcher, i % 9, random
  );

  assert.equal(result.outs, 3);

  assert.equal(
    result.runs,
    result.events.reduce(
      (sum, event) => sum + event.runsScored,
      0
    )
  );

  totalRuns += result.runs;
}

console.log(
  "Average runs per half-inning:",
  (totalRuns / 10000).toFixed(3)
);

pass("10,000 simulated innings maintain scoring consistency");

assert.throws(() =>
  simulateHalfInning(
    lineup.slice(0, 8), pitcher, 0, random
  )
);

assert.throws(() =>
  simulateHalfInning(
    lineup, pitcher, 9, random
  )
);

assert.throws(() =>
  simulateHalfInning(
    lineup, pitcher, 0, random,
    { automaticRunnerId: 999 }
  )
);

pass("Invalid inning inputs rejected");

assert.deepEqual(lineup, original);

pass("Original player profiles unchanged");

console.log("ALL 12 HALF-INNING CHECKS PASSED");
