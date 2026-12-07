import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  evaluateDeferredOutrightElectionRecord,
} from "../../src/lib/play-gm/evaluateDeferredOutrightElectionRecord";

function fixture(): GMUniverse {
  return {
    schemaVersion: 1,
    initializedAt: "2026-11-14",
    currentDate: "2026-11-18",
    season: 2027,

    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 120,
      payrollKnown: true,
    }],

    players: [{
      id: 100,
      name: "Test Player",
      age: 25,
      position: "SS",
      bats: "R",
      throws: "R",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 1.5,
      salaryType: "listed",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
      assignmentRights: {
        majorLeagueServiceDays: 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    }],

    transactions: [],

    dfaRecords: [{
      id: "dfa-1",
      playerId: 100,
      teamId: 147,
      designationDate: "2026-11-14",
      resolutionDeadline: "2026-11-21",
      status: "cleared-waivers",
      waiverStartDate: "2026-11-15",
      waiverDeadline: "2026-11-17",
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 1.5,
    }],

    waiverClaims: [],
  };
}


function pass(label: string) {
  console.log(`${label}: PASS`);
}

const universe = fixture();

const playerId = universe.players[0].id;
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const assigned = outrightPlayerAssignment(
  universe,
  teamId,
  recordId,
  {
    playerId,
    dfaRecordId: recordId,
    decision: "accept-assignment",
    decisionDate: universe.currentDate,
    writtenConsent: false,
  }
);

const before = structuredClone(assigned);

const result = evaluateDeferredOutrightElectionRecord(
  assigned,
  playerId
);

assert.equal(result.status, "pending");
assert.equal(result.validPendingElection, true);
pass("Valid deferred election recognized");

assert.equal(result.teamId, teamId);
assert.equal(result.recordId, recordId);
assert.equal(result.assignmentDate, universe.currentDate);
pass("Original assignment association preserved");

const absent = evaluateDeferredOutrightElectionRecord(
  universe,
  playerId
);

assert.equal(absent.status, "no-election");
assert.equal(absent.validPendingElection, false);
pass("Players without deferred elections excluded");

for (const status of [
  "exercised",
  "cancelled",
  "expired",
] as const) {
  const completed = structuredClone(assigned);

  completed.players[0]
    .assignmentRights!
    .deferredOutrightElection!.status = status;

  const evaluation =
    evaluateDeferredOutrightElectionRecord(
      completed,
      playerId
    );

  assert.equal(evaluation.status, status);
  assert.equal(evaluation.validPendingElection, false);
}
pass("Previously resolved election records protected");

const transferred = structuredClone(assigned);

transferred.players[0].organizationId = 111;

assert.equal(
  evaluateDeferredOutrightElectionRecord(
    transferred, playerId
  ).status,
  "ownership-changed"
);
pass("Changed organization flagged");

const promoted = structuredClone(assigned);

promoted.players[0].rosterStatus = "40-man";
promoted.players[0].onFortyMan = true;

assert.equal(
  evaluateDeferredOutrightElectionRecord(
    promoted, playerId
  ).status,
  "roster-changed"
);
pass("Changed roster status flagged");

const missing = structuredClone(assigned);
missing.dfaRecords = [];

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    missing, playerId
  ),
  /Invalid deferred election DFA record/
);
pass("Missing original assignment rejected");

const duplicate = structuredClone(assigned);

duplicate.dfaRecords!.push(
  structuredClone(duplicate.dfaRecords![0])
);

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    duplicate, playerId
  ),
  /Invalid deferred election DFA record/
);
pass("Duplicate assignment records rejected");

const mismatched = structuredClone(assigned);
mismatched.dfaRecords![0].playerId = 999;

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    mismatched, playerId
  ),
  /assignment mismatch/
);
pass("Incorrect assignment association rejected");

const invalidStatus = structuredClone(assigned);
invalidStatus.dfaRecords![0].status = "released";

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    invalidStatus, playerId
  ),
  /assignment mismatch/
);
pass("Non-outright transactions rejected");

const future = structuredClone(assigned);
future.currentDate = "2026-11-01";

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    future, playerId
  ),
  /assignment is in the future/
);
pass("Future assignment records rejected");

const invalidRoster = structuredClone(assigned);
invalidRoster.teams[0].playerIds = [];

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    invalidRoster, playerId
  ),
  /Invalid deferred election roster ownership/
);
pass("Inconsistent roster ownership rejected");

assert.throws(
  () => evaluateDeferredOutrightElectionRecord(
    assigned, 999
  ),
  /Invalid deferred election player/
);
pass("Unknown players rejected");

assert.deepEqual(assigned, before);
pass("Original universe and election records preserved");

console.log(
  "\nDEFERRED ELECTION RECORD TESTS: PASS"
);
