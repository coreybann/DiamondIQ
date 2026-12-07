import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  resolveDeferredElectionStatus,
} from "../../src/lib/play-gm/resolveDeferredElectionStatus";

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


const calendar = {
  season: 2027,
  seasonEndDate: "2027-10-03",
};

const before = structuredClone(assigned);

function resolve(currentDate: string) {
  return resolveDeferredElectionStatus(
    { ...assigned, currentDate },
    playerId,
    calendar
  );
}

const waiting = resolve("2027-07-01");

assert.equal(waiting.updated, false);
assert.equal(waiting.status, "unchanged");
pass("Pending in-season election preserved");

const open = resolve("2027-10-10");

assert.equal(open.updated, false);
assert.equal(open.evaluation.canElect, true);
pass("Open election rights preserved");

assert.equal(
  resolve("2027-10-15").updated,
  false
);
pass("Election rights preserved through deadline");

const expired = resolve("2027-10-16");

assert.equal(expired.updated, true);
assert.equal(expired.status, "expired");

assert.equal(
  expired.universe.players[0]
    .assignmentRights!
    .deferredOutrightElection!.status,
  "expired"
);
pass("Expired election recorded automatically");

const repeated = resolveDeferredElectionStatus(
  expired.universe,
  playerId,
  calendar
);

assert.equal(repeated.updated, false);
assert.equal(repeated.universe, expired.universe);
pass("Repeated expiration prevents duplicate updates");

for (const status of [
  "exercised",
  "cancelled",
  "expired",
] as const) {
  const completed = structuredClone(assigned);

  completed.currentDate = "2027-10-16";

  completed.players[0]
    .assignmentRights!
    .deferredOutrightElection!.status = status;

  const result = resolveDeferredElectionStatus(
    completed,
    playerId,
    calendar
  );

  assert.equal(result.updated, false);
  assert.equal(result.universe, completed);
}
pass("Previously resolved elections preserved");

const transferred = structuredClone(assigned);

transferred.players[0].organizationId = 111;
transferred.currentDate = "2027-10-16";

const ownershipReview = resolveDeferredElectionStatus(
  transferred,
  playerId,
  calendar
);

assert.equal(ownershipReview.requiresReview, true);
assert.equal(ownershipReview.updated, false);
pass("Organization changes require review");

const promoted = structuredClone(assigned);

promoted.players[0].rosterStatus = "40-man";
promoted.players[0].onFortyMan = true;
promoted.currentDate = "2027-10-16";

const rosterReview = resolveDeferredElectionStatus(
  promoted,
  playerId,
  calendar
);

assert.equal(rosterReview.requiresReview, true);
assert.equal(rosterReview.updated, false);
pass("Major League roster changes require review");

const absent = resolveDeferredElectionStatus(
  universe,
  playerId,
  calendar
);

assert.equal(absent.updated, false);
assert.equal(absent.requiresReview, false);
pass("Players without election rights excluded");

assert.equal(
  expired.universe.players[0]
    .assignmentRights!.previousCareerOutrights,
  assigned.players[0]
    .assignmentRights!.previousCareerOutrights
);
pass("Career outright history preserved");

assert.deepEqual(
  expired.universe.teams,
  assigned.teams
);
pass("Organization ownership and payroll preserved");

assert.deepEqual(
  expired.universe.dfaRecords,
  assigned.dfaRecords
);
pass("Original DFA records preserved");

assert.deepEqual(
  expired.universe.transactions,
  assigned.transactions
);
pass("Expiration does not create a release transaction");

assert.deepEqual(assigned, before);
pass("Original universe and election rights preserved");

console.log(
  "\nDEFERRED ELECTION STATUS TESTS: PASS"
);
