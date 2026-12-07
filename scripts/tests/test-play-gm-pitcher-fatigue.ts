import assert from "node:assert/strict";

import {
  accumulatePitcherFatigue,
  calculatePitchingFatigueIncrease,
} from "../../src/lib/play-gm/accumulatePitcherFatigue";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

function pass(message: string) {
  console.log(message + ": PASS");
}

const fresh = createPlayerFatigue(1);
const original = structuredClone(fresh);

const starter = {
  playerId: 1,
  battersFaced: 25,
  outsRecorded: 18,
};

const reliever = {
  playerId: 1,
  battersFaced: 4,
  outsRecorded: 3,
};

const starterIncrease =
  calculatePitchingFatigueIncrease(starter);

const relieverIncrease =
  calculatePitchingFatigueIncrease(reliever);

assert.ok(starterIncrease > relieverIncrease);
assert.ok(relieverIncrease > 0);

pass("Starting pitchers accumulate greater workload fatigue");

const started = accumulatePitcherFatigue(
  fresh, starter, "2027-04-01"
);

assert.equal(started.fatigue, starterIncrease);
assert.equal(started.recentBattersFaced, 25);
assert.equal(started.recentPitchingOuts, 18);

pass("Pitching fatigue and workload recorded");

assert.equal(started.lastGameDate, "2027-04-01");
assert.equal(started.consecutiveGamesPlayed, 1);
assert.equal(started.consecutiveDaysRested, 0);

pass("Appearance date and rest counters updated");

const relieved = accumulatePitcherFatigue(
  fresh, reliever, "2027-04-01"
);

assert.ok(relieved.fatigue < started.fatigue);

pass("Short relief appearances produce less fatigue");

const nextDay = accumulatePitcherFatigue(
  relieved, reliever, "2027-04-02"
);

assert.equal(nextDay.consecutiveGamesPlayed, 2);

assert.ok(
  nextDay.fatigue - relieved.fatigue >
  relieverIncrease
);

pass("Consecutive-day appearances increase fatigue");

const doubleheader = accumulatePitcherFatigue(
  relieved, reliever, "2027-04-01"
);

assert.equal(
  doubleheader.consecutiveGamesPlayed,
  2
);

assert.equal(doubleheader.recentBattersFaced, 8);

pass("Doubleheader workloads accumulate correctly");

const rested = accumulatePitcherFatigue(
  relieved, reliever, "2027-04-05"
);

assert.equal(rested.consecutiveGamesPlayed, 1);

pass("Appearance streak resets after days without pitching");

const exhausted = accumulatePitcherFatigue(
  { ...fresh, fatigue: 95 },
  starter,
  "2027-04-01"
);

assert.equal(exhausted.fatigue, 100);

pass("Fatigue capped at 100");

assert.equal(
  accumulatePitcherFatigue(
    fresh,
    {
      playerId: 1,
      battersFaced: 0,
      outsRecorded: 0,
    },
    "2027-04-01"
  ),
  fresh
);

pass("No pitching appearance produces no fatigue");

assert.throws(() =>
  accumulatePitcherFatigue(
    fresh,
    { ...starter, playerId: 2 },
    "2027-04-01"
  )
);

pass("Incorrect player workload rejected");

for (const workload of [
  { ...starter, battersFaced: -1 },
  { ...starter, outsRecorded: -1 },
  { ...starter, outsRecorded: 26 },
  { ...starter, battersFaced: 2.5 },
]) {
  assert.throws(() =>
    calculatePitchingFatigueIncrease(workload)
  );
}

pass("Invalid pitching workload rejected");

assert.throws(() =>
  accumulatePitcherFatigue(
    { ...fresh, fatigue: 101 },
    starter,
    "2027-04-01"
  )
);

pass("Invalid fatigue state rejected");

assert.throws(() =>
  accumulatePitcherFatigue(
    fresh, starter, "2027-02-30"
  )
);

assert.throws(() =>
  accumulatePitcherFatigue(
    started, starter, "2027-03-31"
  )
);

pass("Invalid and out-of-order dates rejected");

assert.throws(() =>
  accumulatePitcherFatigue(
    {
      ...fresh,
      lastRecoveryDate: "2027-04-02",
    },
    starter,
    "2027-04-01"
  )
);

pass("Workload cannot precede recovery processing");

assert.deepEqual(fresh, original);

pass("Original fatigue record unchanged");

console.log(
  "Starter fatigue increase:",
  starterIncrease.toFixed(2)
);

console.log(
  "Reliever fatigue increase:",
  relieverIncrease.toFixed(2)
);

console.log("ALL 15 PITCHER FATIGUE CHECKS PASSED");
