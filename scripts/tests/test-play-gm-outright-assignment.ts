import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";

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

function execute(universe = fixture()) {
  return outrightPlayerAssignment(
    universe,
    147,
    "dfa-1"
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const original = fixture();
const before = structuredClone(original);
const result = execute(original);

assert.equal(result.players[0].rosterStatus, "minor-league");
assert.equal(result.players[0].onFortyMan, false);
assert.equal(result.players[0].onActiveRoster, false);
pass("Player outrighted to minor leagues");

assert.equal(result.players[0].organizationId, 147);
assert.deepEqual(result.teams[0].playerIds, [100]);
pass("Organization ownership preserved");

assert.equal(result.players[0].salaryMillions, 1.5);
assert.equal(
  result.players[0].contractStatus,
  original.players[0].contractStatus
);
pass("Existing salary and contract preserved");

assert.deepEqual(result.teams, original.teams);
pass("Organization payroll preserved");

assert.equal(result.dfaRecords![0].status, "outrighted");
assert.equal(
  result.dfaRecords![0].resolvedDate,
  original.currentDate
);
pass("DFA record resolved");

assert.equal(
  result.players[0].assignmentRights?.previousCareerOutrights,
  1
);
pass("Career outright history incremented");

assert.equal(result.transactions.length, 1);
assert.equal(result.transactions[0].type, "roster-move");
assert.deepEqual(result.transactions[0].playerIds, [100]);
pass("Outright transaction recorded");

assert.throws(
  () => execute(result),
  /must clear waivers/
);
pass("Duplicate outright prevented");

const pending = fixture();
pending.dfaRecords![0].status = "on-waivers";

assert.throws(
  () => execute(pending),
  /must clear waivers/
);
pass("Premature outright prevented");

const expired = fixture();
expired.currentDate = "2026-11-22";

assert.throws(
  () => execute(expired),
  /deadline has passed/
);
pass("Expired DFA deadline enforced");

const unknown = fixture();
unknown.players[0].assignmentRights = undefined;

assert.throws(
  () => execute(unknown),
  /require review/
);
pass("Unknown assignment rights protected");

const veteran = fixture();
veteran.players[0].assignmentRights!.majorLeagueServiceDays = 860;

assert.throws(
  () => execute(veteran),
  /consent is required/
);
pass("Veteran consent rights protected");

const election = fixture();
election.players[0].assignmentRights!.majorLeagueServiceDays = 516;

assert.throws(
  () => execute(election),
  /free-agency election/
);
pass("Three-year election rights protected");

const repeat = fixture();
repeat.players[0].assignmentRights!.previousCareerOutrights = 1;

assert.throws(
  () => execute(repeat),
  /free-agency election/
);
pass("Repeat outright election rights protected");

const superTwo = fixture();
superTwo.players[0].assignmentRights!.priorSeasonSuperTwo = true;

assert.throws(
  () => execute(superTwo),
  /free-agency election/
);
pass("Super Two election rights protected");

assert.throws(
  () => outrightPlayerAssignment(fixture(), 111, "dfa-1"),
  /does not own/
);
pass("Unauthorized team prevented");

const invalidRoster = fixture();
invalidRoster.players[0].onFortyMan = true;

assert.throws(
  () => execute(invalidRoster),
  /Invalid player roster status/
);
pass("Invalid roster status rejected");

const conflicting = fixture();

conflicting.dfaRecords!.push({
  ...conflicting.dfaRecords![0],
  id: "dfa-2",
});

assert.throws(
  () => execute(conflicting),
  /Conflicting unresolved DFA record/
);
pass("Conflicting DFA record rejected");

assert.deepEqual(original, before);
pass("Original universe preserved");

const accepted = {
  playerId: 100,
  dfaRecordId: "dfa-1",
  decision: "accept-assignment" as const,
  decisionDate: "2026-11-18",
  writtenConsent: false,
};

const arbitrationAccepted = fixture();

arbitrationAccepted.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const arbitrationResult = outrightPlayerAssignment(
  arbitrationAccepted, 147, "dfa-1", accepted
);

assert.equal(
  arbitrationResult.players[0].rosterStatus,
  "minor-league"
);
pass("Eligible player acceptance permits outright");

assert.deepEqual(
  arbitrationResult.players[0]
    .assignmentRights?.deferredOutrightElection,
  {
    dfaRecordId: "dfa-1",
    teamId: 147,
    assignmentDate: "2026-11-18",
    status: "pending",
  }
);
pass("Deferred election rights recorded");

const veteranAccepted = fixture();

veteranAccepted.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

assert.throws(
  () => outrightPlayerAssignment(
    veteranAccepted, 147, "dfa-1", accepted
  ),
  /Written player consent is required/
);
pass("Veteran written consent enforced");

const veteranResult = outrightPlayerAssignment(
  veteranAccepted, 147, "dfa-1",
  { ...accepted, writtenConsent: true }
);

assert.equal(
  veteranResult.players[0].rosterStatus,
  "minor-league"
);
pass("Veteran voluntary assignment completed");

assert.deepEqual(
  veteranResult.teams,
  veteranAccepted.teams
);
pass("Veteran payroll obligation preserved");

const repeatAccepted = fixture();

repeatAccepted.players[0]
  .assignmentRights!.previousCareerOutrights = 1;

const repeatResult = outrightPlayerAssignment(
  repeatAccepted, 147, "dfa-1", accepted
);

assert.equal(
  repeatResult.players[0]
    .assignmentRights?.previousCareerOutrights,
  2
);

assert.equal(
  repeatResult.players[0]
    .assignmentRights?.deferredOutrightElection?.status,
  "pending"
);
pass("Repeat outright acceptance preserves election");

assert.throws(
  () => outrightPlayerAssignment(
    arbitrationAccepted, 147, "dfa-1",
    { ...accepted, playerId: 200 }
  ),
  /Invalid accepted outright decision/
);
pass("Other player consent rejected");

assert.throws(
  () => outrightPlayerAssignment(
    arbitrationAccepted, 147, "dfa-1",
    { ...accepted, dfaRecordId: "dfa-2" }
  ),
  /Invalid accepted outright decision/
);
pass("Unrelated DFA consent rejected");

assert.throws(
  () => outrightPlayerAssignment(
    arbitrationAccepted, 147, "dfa-1",
    { ...accepted, decisionDate: "2026-11-17" }
  ),
  /Invalid accepted outright decision/
);
pass("Stale decision rejected");

assert.throws(
  () => outrightPlayerAssignment(
    unknown, 147, "dfa-1", accepted
  ),
  /require review/
);
pass("Acceptance cannot bypass unknown rights");

assert.throws(
  () => outrightPlayerAssignment(
    veteranResult, 147, "dfa-1",
    { ...accepted, writtenConsent: true }
  ),
  /must clear waivers/
);
pass("Accepted assignment cannot execute twice");

assert.equal(
  veteranAccepted.players[0].rosterStatus,
  "designated-for-assignment"
);

assert.equal(
  veteranAccepted.players[0]
    .assignmentRights?.deferredOutrightElection,
  undefined
);
pass("Original consent transaction universe preserved");

console.log("\nOUTRIGHT ASSIGNMENT EXECUTION TESTS: PASS");
