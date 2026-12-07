import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  executeFinancialOutrightElection,
} from "../../src/lib/play-gm/executeFinancialOutrightElection";
import {
  canSignFreeAgent,
} from "../../src/lib/play-gm/canSignFreeAgent";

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

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

const before = structuredClone(universe);
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;
const playerId = universe.players[0].id;

const protection = {
  remainingGuaranteedSalaryMillions: 15,
  guaranteedSalaryProtectedOnElectionMillions: 15,
};

const protectionBefore = structuredClone(protection);

const result = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  protection
);

assert.equal(result.players[0].organizationId, null);
assert.equal(result.players[0].rosterStatus, "free-agent");
pass("Player successfully enters free agency");

assert.equal(
  result.teams[0].playerIds.includes(playerId),
  false
);
pass("Player removed from originating organization");

assert.equal(result.dfaRecords![0].status, "released");
pass("DFA record successfully resolved");

assert.equal(result.retainedSalaryObligations!.length, 1);
pass("Exactly one salary obligation created");

const obligation = result.retainedSalaryObligations![0];

assert.equal(obligation.totalRetainedSalaryMillions, 15);
assert.equal(obligation.totalForfeitedSalaryMillions, 0);
pass("Protected compensation automatically recorded");

assert.equal(obligation.retainedSalaryMillions, null);
assert.equal(obligation.status, "requires-review");
pass("Annual payment allocation remains protected");

assert.equal(
  result.teams[0].payrollMillions,
  universe.teams[0].payrollMillions
);
pass("Payroll not prematurely reduced");

const forfeited = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  }
);

const forfeitedObligation =
  forfeited.retainedSalaryObligations![0];

assert.equal(
  forfeitedObligation.totalForfeitedSalaryMillions,
  15
);
assert.equal(
  forfeitedObligation.totalRetainedSalaryMillions,
  0
);
assert.equal(forfeitedObligation.status, "resolved");
pass("Confirmed forfeiture resolves salary obligation");

const partial = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 6,
  }
);

assert.equal(
  partial.retainedSalaryObligations![0]
    .totalRetainedSalaryMillions,
  6
);
assert.equal(
  partial.retainedSalaryObligations![0]
    .totalForfeitedSalaryMillions,
  9
);
pass("Partial retained salary recorded automatically");

const unknown = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId
);

assert.equal(
  unknown.retainedSalaryObligations![0]
    .totalRetainedSalaryMillions,
  null
);
assert.equal(
  unknown.retainedSalaryObligations![0].status,
  "requires-review"
);
pass("Unknown financial obligations preserved");

assert.equal(
  canSignFreeAgent(result, playerId).eligible,
  true
);
pass("Released player eligible for free-agent signing");

assert.throws(
  () => executeFinancialOutrightElection(
    result,
    teamId,
    recordId,
    protection
  )
);
pass("Duplicate election execution prevented");

assert.throws(
  () => executeFinancialOutrightElection(
    universe,
    teamId,
    recordId,
    {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: 10,
    }
  ),
  /Protected salary exceeds/
);
pass("Invalid contractual protection prevents execution");

assert.throws(
  () => executeFinancialOutrightElection(
    universe,
    999,
    recordId,
    protection
  ),
  /Invalid financial outright record/
);
pass("Unauthorized organization rejected");

assert.deepEqual(universe, before);
assert.deepEqual(protection, protectionBefore);
pass("Original universe and contractual inputs preserved");

console.log(
  "\nFINANCIAL OUTRIGHT ELECTION TESTS: PASS"
);
