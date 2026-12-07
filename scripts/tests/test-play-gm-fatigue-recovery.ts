import assert from "node:assert/strict";

import {
  recoverPlayerFatigue,
} from "../../src/lib/play-gm/recoverPlayerFatigue";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

import {
  accumulatePitcherFatigue,
} from "../../src/lib/play-gm/accumulatePitcherFatigue";

import {
  accumulatePositionPlayerFatigue,
} from "../../src/lib/play-gm/accumulatePositionPlayerFatigue";

function pass(message: string) {
  console.log(message + ": PASS");
}

const pitcher = {
  position: "SP",
  age: 27,
};

const hitter = {
  position: "OF",
  age: 27,
};

const fatigued = {
  ...createPlayerFatigue(1),
  fatigue: 80,
  lastGameDate: "2027-04-01",
  consecutiveGamesPlayed: 3,
  recentPlateAppearances: 20,
  recentPitchingOuts: 18,
  recentBattersFaced: 25,
};

const original = structuredClone(fatigued);

const overnight = recoverPlayerFatigue(
  fatigued,
  pitcher,
  "2027-04-02"
);

assert.equal(overnight.fatigue, 66);

pass("Overnight pitcher recovery applied");

const rested = recoverPlayerFatigue(
  overnight,
  pitcher,
  "2027-04-03"
);

assert.equal(rested.fatigue, 42);

pass("Rest days provide additional recovery");

assert.equal(
  overnight.consecutiveGamesPlayed,
  3
);

assert.equal(
  overnight.consecutiveDaysRested,
  0
);

pass("Overnight recovery preserves appearance streak");

assert.equal(rested.consecutiveGamesPlayed, 0);
assert.equal(rested.consecutiveDaysRested, 1);

pass("Full rest day resets appearance streak");

assert.equal(
  overnight.recentPlateAppearances,
  17
);

assert.equal(
  overnight.recentPitchingOuts,
  15
);

assert.equal(
  overnight.recentBattersFaced,
  21
);

pass("Recent workload counters decay");

assert.equal(
  overnight.lastRecoveryDate,
  "2027-04-02"
);

pass("Recovery date recorded");

assert.equal(
  recoverPlayerFatigue(
    overnight,
    pitcher,
    "2027-04-02"
  ),
  overnight
);

pass("Duplicate daily recovery prevented");

const positionRecovery = recoverPlayerFatigue(
  fatigued,
  hitter,
  "2027-04-02"
);

assert.equal(positionRecovery.fatigue, 73);

pass("Position player overnight recovery supported");

const catcherRecovery = recoverPlayerFatigue(
  fatigued,
  { position: "C", age: 27 },
  "2027-04-02"
);

assert.ok(
  catcherRecovery.fatigue >
  positionRecovery.fatigue
);

pass("Catchers recover more slowly");

const olderRecovery = recoverPlayerFatigue(
  fatigued,
  { position: "SP", age: 39 },
  "2027-04-02"
);

assert.ok(
  olderRecovery.fatigue >
  overnight.fatigue
);

pass("Older players recover more slowly");

const fullyRested = recoverPlayerFatigue(
  fatigued,
  pitcher,
  "2027-04-10"
);

assert.equal(fullyRested.fatigue, 0);

pass("Extended rest restores full readiness");

assert.deepEqual(
  recoverPlayerFatigue(
    fatigued,
    pitcher,
    "2027-04-03"
  ),
  rested
);

pass("Multiple recovery days match daily processing");

const fresh = createPlayerFatigue(2);

const freshRecovery = recoverPlayerFatigue(
  fresh,
  hitter,
  "2027-04-02"
);

assert.equal(freshRecovery.fatigue, 0);

pass("Fatigue never falls below zero");

assert.throws(() =>
  recoverPlayerFatigue(
    overnight,
    pitcher,
    "2027-04-01"
  )
);

assert.throws(() =>
  recoverPlayerFatigue(
    fatigued,
    pitcher,
    "2027-02-30"
  )
);

pass("Invalid and out-of-order recovery dates rejected");

assert.throws(() =>
  recoverPlayerFatigue(
    { ...fatigued, fatigue: 101 },
    pitcher,
    "2027-04-02"
  )
);

assert.throws(() =>
  recoverPlayerFatigue(
    { ...fatigued, recentBattersFaced: -1 },
    pitcher,
    "2027-04-02"
  )
);

pass("Invalid fatigue and workload states rejected");

let starter = accumulatePitcherFatigue(
  createPlayerFatigue(3),
  {
    playerId: 3,
    battersFaced: 25,
    outsRecorded: 18,
  },
  "2027-04-01"
);

for (let day = 2; day <= 6; day++) {
  starter = recoverPlayerFatigue(
    starter,
    pitcher,
    "2027-04-0" + day
  );
}

assert.equal(starter.fatigue, 0);

pass("Starting pitcher recovers between rotation turns");

let everyday = createPlayerFatigue(4);

for (let day = 1; day <= 20; day++) {
  const date =
    "2027-04-" + String(day).padStart(2, "0");

  everyday = recoverPlayerFatigue(
    everyday,
    hitter,
    date
  );

  everyday = accumulatePositionPlayerFatigue(
    everyday,
    {
      playerId: 4,
      plateAppearances: 4,
      position: "OF",
      age: 27,
    },
    date
  );
}

assert.ok(everyday.fatigue > 7);
assert.ok(everyday.fatigue <= 100);

pass("Extended consecutive play accumulates fatigue");

assert.deepEqual(fatigued, original);

pass("Original fatigue record unchanged");

console.log("Pitcher overnight recovery: 14");
console.log("Pitcher full rest recovery: 24");
console.log(
  "Position player fatigue after 20 consecutive games:",
  everyday.fatigue.toFixed(2)
);

console.log("ALL 18 FATIGUE RECOVERY CHECKS PASSED");
