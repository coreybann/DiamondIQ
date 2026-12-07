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


import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  buildRetainedPayrollBaseline,
} from "../../src/lib/play-gm/buildRetainedPayrollBaseline";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

const universe = fixture();

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

const before = structuredClone(universe);

const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;
const originalPayroll = universe.teams[0].payrollMillions;

const protection = {
  remainingGuaranteedSalaryMillions: 15,
  guaranteedSalaryProtectedOnElectionMillions: 15,
};

const elected = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  protection,
  5
);

assert.equal(
  elected.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  5
);
pass("Confirmed payroll inclusion recorded during election");

assert.equal(
  elected.teams[0].payrollMillions,
  originalPayroll
);
pass("Election preserves existing payroll balance");

assert.equal(
  buildRetainedPayrollBaseline(
    elected, teamId
  ).includedRetainedSalaryMillions,
  5
);
pass("Transaction establishes accounting baseline");

const blocked = reconcileTeamRetainedPayroll(
  elected, teamId
);

assert.equal(blocked.applied, false);
pass("Unallocated obligations prevent premature adjustment");

const scheduled = {
  ...elected,
  retainedSalaryObligations: [
    applyRetainedSalarySchedule(
      elected.retainedSalaryObligations![0],
      [
        { season: 2027, retainedSalaryMillions: 4 },
        { season: 2028, retainedSalaryMillions: 5 },
        { season: 2029, retainedSalaryMillions: 6 },
      ]
    ),
  ],
};

const reconciled = reconcileTeamRetainedPayroll(
  scheduled, teamId
);

assert.equal(reconciled.applied, true);
assert.equal(
  reconciled.universe.teams[0].payrollMillions,
  originalPayroll - 1
);
pass("Scheduled retained salary reconciles against original inclusion");

assert.equal(
  reconciled.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  4
);
pass("Ledger reflects adjusted payroll inclusion");

const repeated = reconcileTeamRetainedPayroll(
  reconciled.universe, teamId
);

assert.equal(repeated.applied, false);
assert.equal(repeated.ledgerUpdated, false);
pass("Repeated reconciliation prevents double counting");

const forfeited = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  },
  5
);

const cleared = reconcileTeamRetainedPayroll(
  forfeited, teamId
);

assert.equal(
  cleared.universe.teams[0].payrollMillions,
  originalPayroll - 5
);
pass("Confirmed forfeiture removes previously included salary");

const excluded = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  protection,
  0
);

assert.equal(
  buildRetainedPayrollBaseline(
    excluded, teamId
  ).includedRetainedSalaryMillions,
  0
);
pass("Confirmed zero payroll inclusion supported");

const unknown = executeFinancialOutrightElection(
  universe,
  teamId,
  recordId,
  protection
);

assert.equal(
  unknown.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  null
);
pass("Missing payroll information remains unknown");

assert.equal(
  reconcileTeamRetainedPayroll(
    unknown, teamId
  ).applied,
  false
);
pass("Unknown accounting prevents payroll changes");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(
    () => executeFinancialOutrightElection(
      universe,
      teamId,
      recordId,
      protection,
      amount
    ),
    /Invalid election payroll inclusion/
  );
}
pass("Invalid payroll inclusion rejected");

assert.throws(
  () => executeFinancialOutrightElection(
    universe,
    teamId,
    recordId,
    protection,
    originalPayroll + 1
  ),
  /exceeds team payroll/
);
pass("Excessive payroll inclusion rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log(
  "\nELECTION PAYROLL ACCOUNTING TESTS: PASS"
);
