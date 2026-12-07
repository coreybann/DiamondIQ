import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  executeDeferredOutrightElection as productionExecuteDeferredOutrightElection,
} from "../../src/lib/play-gm/executeDeferredOutrightElection";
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

const eligible: GMUniverse = {
  ...assigned,
  currentDate: "2027-10-10",
};

const before = structuredClone(eligible);

const result = executeDeferredOutrightElection(
  eligible,
  playerId,
  calendar
);

const player = result.players.find(
  entry => entry.id === playerId
)!;

assert.equal(player.organizationId, null);
assert.equal(player.rosterStatus, "free-agent");
pass("Deferred election successfully enters free agency");

assert.equal(player.onFortyMan, false);
assert.equal(player.onActiveRoster, false);
pass("Free-agent roster status correctly established");

assert.equal(
  result.teams[0].playerIds.includes(playerId),
  false
);
pass("Player removed from originating organization");

assert.equal(
  player.assignmentRights!.deferredOutrightElection!.status,
  "exercised"
);
pass("Deferred election marked exercised");

assert.equal(
  player.assignmentRights!.previousCareerOutrights,
  eligible.players[0].assignmentRights!.previousCareerOutrights
);
pass("Career outright history preserved");

assert.deepEqual(
  result.dfaRecords,
  eligible.dfaRecords
);
pass("Original outright transaction preserved");

assert.equal(
  canSignFreeAgent(result, playerId).eligible,
  true
);
pass("Player registered in free-agent market");

assert.equal(
  result.retainedSalaryObligations!.length,
  1
);

const obligation = result.retainedSalaryObligations![0];

assert.equal(obligation.sourceRecordId, recordId);
assert.equal(obligation.teamId, teamId);
assert.equal(obligation.playerId, playerId);
pass("Deferred election salary obligation created");

assert.equal(obligation.retainedSalaryMillions, null);
assert.equal(obligation.status, "requires-review");
pass("Unknown contractual obligations preserved");

assert.equal(
  result.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions
);
assert.equal(result.teams[0].payrollKnown, false);
pass("Payroll protected against premature adjustments");

assert.equal(
  result.transactions.length,
  eligible.transactions.length + 1
);
assert.equal(result.transactions.at(-1)?.type, "release");
pass("Deferred election transaction recorded");

assert.throws(
  () => executeDeferredOutrightElection(
    result, playerId, calendar
  ),
  /Deferred election is not available/
);
pass("Duplicate election execution prevented");

for (const currentDate of [
  "2027-07-01",
  "2027-10-16",
]) {
  assert.throws(
    () => executeDeferredOutrightElection(
      { ...eligible, currentDate },
      playerId,
      calendar
    ),
    /Deferred election is not available/
  );
}
pass("Election outside valid window rejected");

const promoted = structuredClone(eligible);
promoted.players[0].rosterStatus = "40-man";
promoted.players[0].onFortyMan = true;

assert.throws(
  () => executeDeferredOutrightElection(
    promoted, playerId, calendar
  ),
  /Deferred election is not available/
);
pass("Players returned to Major League roster protected");

const duplicate = structuredClone(eligible);

duplicate.retainedSalaryObligations = [
  structuredClone(obligation),
];

assert.throws(
  () => executeDeferredOutrightElection(
    duplicate, playerId, calendar
  ),
  /obligation already exists/
);
pass("Duplicate salary obligations prevented");

assert.deepEqual(eligible, before);
pass("Original universe and election rights preserved");

console.log(
  "\nDEFERRED ELECTION EXECUTION TESTS: PASS"
);


function executeDeferredOutrightElection(
  ...args: Parameters<typeof productionExecuteDeferredOutrightElection>
) {
  args[3] = {
    forfeitsTerminationPay: false,
    writtenAssociationConfirmation: false,
  };

  return productionExecuteDeferredOutrightElection(...args);
}
