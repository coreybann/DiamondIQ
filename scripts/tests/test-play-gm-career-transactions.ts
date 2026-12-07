import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializePlayerCareerHistory,
  getPlayerCareerRecord,
} from "../../src/lib/play-gm/initializePlayerCareerHistory";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function makePlayer(
  id: number,
  organizationId: number | null
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age: 25,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus:
      organizationId === null
        ? "free-agent"
        : "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Unknown",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };
}

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, index) => ({
      id: index + 1,
      name: "Team " + (index + 1),
      abbreviation: "T" + (index + 1),
      playerIds: index === 0 ? [100] : [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
  players: [
    makePlayer(100, 1),
    makePlayer(200, null),
  ],
  transactions: [],
};


import {
  updateCareerOrganizationHistory,
} from "../../src/lib/play-gm/updateCareerOrganizationHistory";

const snapshot = structuredClone(universe);

const initialized =
  updateCareerOrganizationHistory(universe);

assert.equal(
  getPlayerCareerRecord(initialized, 100)
    ?.organizations[0].teamId,
  1
);
pass("Starting organization preserved");

assert.equal(
  updateCareerOrganizationHistory(initialized),
  initialized
);
pass("Unchanged organization history is idempotent");

const traded = structuredClone(initialized);

traded.currentDate = "2027-01-10";
traded.players[0].organizationId = 2;
traded.teams[0].playerIds = [];
traded.teams[1].playerIds = [100];

traded.transactions.push({
  id: "trade-100",
  date: traded.currentDate,
  type: "trade",
  teamIds: [1, 2],
  playerIds: [100],
  description: "Player 100 traded to Team 2",
});

const afterTrade =
  updateCareerOrganizationHistory(traded);

const tradedCareer =
  getPlayerCareerRecord(afterTrade, 100)!;

assert.equal(tradedCareer.organizations.length, 2);
pass("Trade creates new organization tenure");

assert.equal(
  tradedCareer.organizations[0].departedDate,
  "2027-01-10"
);
pass("Previous organization tenure closed");

assert.equal(
  tradedCareer.organizations[1].teamId,
  2
);
pass("Acquiring organization recorded");

assert.equal(
  tradedCareer.organizations[1].joinedDate,
  "2027-01-10"
);
pass("New organization observation date recorded");

assert.equal(
  tradedCareer.organizations[1].departedDate,
  null
);
pass("Current organization tenure remains open");

assert.equal(
  tradedCareer.transactions[0].type,
  "trade"
);
pass("Trade recorded in player transaction history");

assert.deepEqual(
  tradedCareer.transactions[0].teamIds,
  [1, 2]
);
pass("Trade participants preserved");

assert.equal(
  updateCareerOrganizationHistory(afterTrade),
  afterTrade
);
pass("Repeated updates do not duplicate trades");

const signed = structuredClone(afterTrade);

signed.currentDate = "2027-01-15";
signed.players[1].organizationId = 3;
signed.players[1].rosterStatus = "minor-league";
signed.teams[2].playerIds = [200];

signed.transactions.push({
  id: "signing-200",
  date: signed.currentDate,
  type: "signing",
  teamIds: [3],
  playerIds: [200],
  description: "Player 200 signs with Team 3",
});

const afterSigning =
  updateCareerOrganizationHistory(signed);

const signedCareer =
  getPlayerCareerRecord(afterSigning, 200)!;

assert.equal(
  signedCareer.organizations[0].teamId,
  3
);
pass("Free agent signing creates organization tenure");

assert.equal(
  signedCareer.transactions[0].type,
  "signing"
);
pass("Signing transaction recorded");

const moved = structuredClone(afterSigning);

moved.currentDate = "2027-02-01";

moved.transactions.push({
  id: "roster-200",
  date: moved.currentDate,
  type: "roster-move",
  teamIds: [3],
  playerIds: [200],
  description: "Player 200 receives roster assignment",
});

const afterMove =
  updateCareerOrganizationHistory(moved);

assert.equal(
  getPlayerCareerRecord(afterMove, 200)
    ?.organizations.length,
  1
);
pass("Internal roster moves preserve organization tenure");

assert.equal(
  getPlayerCareerRecord(afterMove, 200)
    ?.transactions.length,
  2
);
pass("Internal roster moves recorded");

const released = structuredClone(afterMove);

released.currentDate = "2027-03-01";
released.players[0].organizationId = null;
released.players[0].rosterStatus = "free-agent";
released.teams[1].playerIds = [];

released.transactions.push({
  id: "release-100",
  date: released.currentDate,
  type: "release",
  teamIds: [2],
  playerIds: [100],
  description: "Player 100 released",
});

const afterRelease =
  updateCareerOrganizationHistory(released);

const releasedCareer =
  getPlayerCareerRecord(afterRelease, 100)!;

assert.equal(
  releasedCareer.organizations[1].departedDate,
  "2027-03-01"
);
pass("Release closes organization tenure");

assert.equal(
  releasedCareer.organizations.filter(
    item => item.departedDate === null
  ).length,
  0
);
pass("Free agents have no active organization tenure");

assert.equal(
  releasedCareer.transactions[1].type,
  "release"
);
pass("Release transaction recorded");

const returned = structuredClone(afterRelease);

returned.currentDate = "2027-03-05";
returned.players[0].organizationId = 1;
returned.players[0].rosterStatus = "minor-league";
returned.teams[0].playerIds = [100];

returned.transactions.push({
  id: "return-100",
  date: returned.currentDate,
  type: "signing",
  teamIds: [1],
  playerIds: [100],
  description: "Player 100 returns to Team 1",
});

const afterReturn =
  updateCareerOrganizationHistory(returned);

const returnedCareer =
  getPlayerCareerRecord(afterReturn, 100)!;

assert.deepEqual(
  returnedCareer.organizations.map(
    item => item.teamId
  ),
  [1, 2, 1]
);
pass("Returning to former organization creates separate tenure");

assert.equal(
  returnedCareer.organizations[0].departedDate,
  "2027-01-10"
);
pass("Previous organization tenures remain unchanged");

assert.deepEqual(
  returnedCareer.transactions.map(
    item => item.transactionId
  ),
  ["trade-100", "release-100", "return-100"]
);
pass("Career transactions remain chronological");

const clearedLog = structuredClone(afterReturn);
clearedLog.transactions = [];

assert.equal(
  getPlayerCareerRecord(
    updateCareerOrganizationHistory(clearedLog),
    100
  )?.transactions.length,
  3
);
pass("Career transactions survive universe log removal");

const duplicate = structuredClone(afterReturn);

duplicate.transactions.push(
  structuredClone(duplicate.transactions[0])
);

assert.throws(() =>
  updateCareerOrganizationHistory(duplicate)
);
pass("Duplicate universe transactions rejected");

const conflicting = structuredClone(afterReturn);
conflicting.transactions[0].description = "Changed";

assert.throws(() =>
  updateCareerOrganizationHistory(conflicting)
);
pass("Conflicting historical transactions rejected");

const future = structuredClone(afterReturn);
future.transactions[0].date = "2028-01-01";

assert.throws(() =>
  updateCareerOrganizationHistory(future)
);
pass("Future transactions rejected");

const invalidTeam = structuredClone(afterReturn);
invalidTeam.transactions[0].teamIds = [999];

assert.throws(() =>
  updateCareerOrganizationHistory(invalidTeam)
);
pass("Unknown transaction organizations rejected");

const invalidTenure = structuredClone(afterReturn);

const invalidCareer =
  invalidTenure.playerCareerHistory!.players.find(
    item => item.identity.playerId === 100
  )!;

invalidCareer.organizations[0].departedDate = null;

assert.throws(() =>
  updateCareerOrganizationHistory(invalidTenure)
);
pass("Multiple open organization tenures rejected");

const restored = JSON.parse(
  JSON.stringify(afterReturn)
) as GMUniverse;

assert.deepEqual(
  restored.playerCareerHistory,
  afterReturn.playerCareerHistory
);
pass("Career organization history survives serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 28);

console.log();
console.log("CAREER TRANSACTION CHECKS: 28/28 PASS");
console.log("CAREER ORGANIZATION HISTORY: PASS");
