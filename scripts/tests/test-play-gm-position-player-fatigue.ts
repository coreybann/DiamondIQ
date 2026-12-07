import assert from "node:assert/strict";

import {
  accumulatePositionPlayerFatigue,
  calculatePositionPlayerFatigueIncrease,
} from "../../src/lib/play-gm/accumulatePositionPlayerFatigue";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

function pass(message: string) {
  console.log(message + ": PASS");
}

const fresh = createPlayerFatigue(1);
const original = structuredClone(fresh);

const workload = {
  playerId: 1,
  plateAppearances: 4,
  position: "OF",
  age: 27,
};

const baseline =
  calculatePositionPlayerFatigueIncrease(workload);

assert.ok(baseline > 0);

pass("Standard position player fatigue calculated");

const catcher =
  calculatePositionPlayerFatigueIncrease({
    ...workload,
    position: "C",
  });

assert.ok(catcher > baseline);

pass("Catchers accumulate additional fatigue");

const designatedHitter =
  calculatePositionPlayerFatigueIncrease({
    ...workload,
    position: "DH",
  });

assert.ok(designatedHitter < baseline);

pass("Designated hitters accumulate less fatigue");

assert.ok(
  calculatePositionPlayerFatigueIncrease({
    ...workload,
    age: 38,
  }) > baseline
);

pass("Older players accumulate greater fatigue");

assert.ok(
  calculatePositionPlayerFatigueIncrease({
    ...workload,
    plateAppearances: 7,
  }) > baseline
);

pass("Longer batting workloads increase fatigue");

const played = accumulatePositionPlayerFatigue(
  fresh, workload, "2027-04-01"
);

assert.equal(played.fatigue, baseline);
assert.equal(played.recentPlateAppearances, 4);
assert.equal(played.lastGameDate, "2027-04-01");
assert.equal(played.consecutiveGamesPlayed, 1);
assert.equal(played.consecutiveDaysRested, 0);

pass("Game participation and workload recorded");

let consecutive = fresh;

for (let day = 1; day <= 5; day++) {
  consecutive = accumulatePositionPlayerFatigue(
    consecutive,
    workload,
    "2027-04-0" + day
  );
}

assert.equal(consecutive.consecutiveGamesPlayed, 5);
assert.equal(consecutive.recentPlateAppearances, 20);
assert.ok(consecutive.fatigue > baseline * 5);

pass("Consecutive games produce additional fatigue");

const doubleheader =
  accumulatePositionPlayerFatigue(
    played, workload, "2027-04-01"
  );

assert.equal(doubleheader.consecutiveGamesPlayed, 2);
assert.equal(doubleheader.recentPlateAppearances, 8);

pass("Doubleheader batting workloads supported");

const afterRest =
  accumulatePositionPlayerFatigue(
    played, workload, "2027-04-04"
  );

assert.equal(afterRest.consecutiveGamesPlayed, 1);

pass("Consecutive game streak resets after rest");

const exhausted =
  accumulatePositionPlayerFatigue(
    { ...fresh, fatigue: 99 },
    workload,
    "2027-04-01"
  );

assert.equal(exhausted.fatigue, 100);

pass("Fatigue capped at 100");

assert.equal(
  accumulatePositionPlayerFatigue(
    fresh,
    { ...workload, plateAppearances: 0 },
    "2027-04-01"
  ),
  fresh
);

pass("No batting participation produces no fatigue");

assert.throws(() =>
  accumulatePositionPlayerFatigue(
    fresh,
    { ...workload, playerId: 2 },
    "2027-04-01"
  )
);

pass("Incorrect player workload rejected");

for (const invalid of [
  { ...workload, plateAppearances: -1 },
  { ...workload, plateAppearances: 2.5 },
  { ...workload, age: -1 },
  { ...workload, position: "" },
]) {
  assert.throws(() =>
    calculatePositionPlayerFatigueIncrease(invalid)
  );
}

pass("Invalid batting workloads rejected");

assert.throws(() =>
  accumulatePositionPlayerFatigue(
    { ...fresh, fatigue: 101 },
    workload,
    "2027-04-01"
  )
);

pass("Invalid fatigue state rejected");

assert.throws(() =>
  accumulatePositionPlayerFatigue(
    fresh, workload, "2027-02-30"
  )
);

assert.throws(() =>
  accumulatePositionPlayerFatigue(
    played, workload, "2027-03-31"
  )
);

assert.throws(() =>
  accumulatePositionPlayerFatigue(
    {
      ...fresh,
      lastRecoveryDate: "2027-04-02",
    },
    workload,
    "2027-04-01"
  )
);

pass("Invalid and out-of-order dates rejected");

assert.equal(
  played.recentBattersFaced,
  fresh.recentBattersFaced
);

assert.equal(
  played.recentPitchingOuts,
  fresh.recentPitchingOuts
);

assert.deepEqual(fresh, original);

pass("Pitching workload and original record preserved");

console.log(
  "Standard position player fatigue:",
  baseline.toFixed(2)
);

console.log(
  "Catcher fatigue:",
  catcher.toFixed(2)
);

console.log(
  "Designated hitter fatigue:",
  designatedHitter.toFixed(2)
);

console.log("ALL 16 POSITION PLAYER FATIGUE CHECKS PASSED");
