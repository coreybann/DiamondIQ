import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";
import {
  buildRetainedPayrollBaseline,
} from "../../src/lib/play-gm/buildRetainedPayrollBaseline";

import {
  runFinanciallyEvaluatedDeferredElectionRound as productionRunFinanciallyEvaluatedDeferredElectionRound,
  type GMDeferredElectionContractProtection,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedDeferredElectionRound";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  runDynamicDeferredElectionRound,
} from "../../src/lib/play-gm/runDynamicDeferredElectionRound";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";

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
  ...structuredClone(assigned),
  currentDate: "2027-10-10",
};

for (let index = 0; index < 8; index++) {
  const depthPlayer = {
    ...structuredClone(eligible.players[0]),
    id: 1000 + index,
    name: `Depth Player ${index}`,
    rosterStatus: "40-man" as const,
    onFortyMan: true,
    onActiveRoster: false,
    assignmentRights: undefined,
  };

  eligible.players.push(depthPlayer);
  eligible.teams[0].playerIds.push(depthPlayer.id);
}

type Projections = Parameters<
  typeof runDynamicDeferredElectionRound
>[3];

const projections: Projections = new Map();

const valuation = evaluateFreeAgentValue(
  {
    playerId,
    age: 28,
    position: eligible.players[0].position,
    war2025_2026: 3,
  },
  projections
);

const valuations = [
  {
    ...valuation,
    projectedWar: 1.5,
    marketContract: {
      ...valuation.marketContract,
      years: 3,
      aavMillions: 5,
    },
  },
];

const risk = new Map([[playerId, 0]]);
const provider = () => calendar;


const before = structuredClone(eligible);
const historical = new Map([[playerId, 3]]);

const protection: GMDeferredElectionContractProtection = {
  remainingGuaranteedSalaryMillions: 15,
  guaranteedSalaryProtectedOnElectionMillions: 15,
};

const protectionBefore = structuredClone(protection);

function run(
  overrides: Partial<GMDeferredElectionContractProtection> = {}
) {
  return runFinanciallyEvaluatedDeferredElectionRound(
    eligible,
    provider,
    valuations,
    projections,
    historical,
    new Map([
      [playerId, { ...protection, ...overrides }],
    ])
  );
}

const protectedElection = run();

assert.equal(
  protectedElection.salaryRiskByPlayer.get(playerId),
  0
);
pass("Fully protected contract has zero salary exposure");

assert.equal(
  protectedElection.summary.electedFreeAgency,
  1
);
pass("Complete financial context enables deferred election");

const partial = run({
  guaranteedSalaryProtectedOnElectionMillions: 9,
});

assert.equal(
  partial.salaryRiskByPlayer.get(playerId),
  6
);
pass("Partial contractual protection evaluated");

assert.equal(
  partial.normalization.annualizedRiskByPlayer.get(playerId),
  2
);
pass("Multiyear salary exposure annualized");

const forfeiture = run({
  guaranteedSalaryProtectedOnElectionMillions: 0,
});

assert.equal(
  forfeiture.salaryRiskByPlayer.get(playerId),
  15
);

assert.equal(
  forfeiture.normalization.annualizedRiskByPlayer.get(playerId),
  5
);

assert.equal(forfeiture.summary.remained, 1);
pass("Contract forfeiture influences player decisions");

const noGuarantee = run({
  remainingGuaranteedSalaryMillions: 0,
  guaranteedSalaryProtectedOnElectionMillions: null,
});

assert.equal(
  noGuarantee.salaryRiskByPlayer.get(playerId),
  0
);
pass("Confirmed absence of guaranteed salary supported");

const unknown = run({
  guaranteedSalaryProtectedOnElectionMillions: null,
});

assert.equal(
  unknown.salaryRiskByPlayer.get(playerId),
  null
);

assert.equal(unknown.summary.requiresReview, 1);
assert.equal(unknown.summary.updated, 0);
pass("Unknown contractual protection prevents automatic election");

const missing = runFinanciallyEvaluatedDeferredElectionRound(
  eligible,
  provider,
  valuations,
  projections,
  historical,
  new Map()
);

assert.equal(missing.summary.requiresReview, 1);
assert.equal(missing.summary.updated, 0);
pass("Missing contract information remains unresolved");

const generated = runFinanciallyEvaluatedDeferredElectionRound(
  eligible,
  provider,
  [],
  projections,
  historical,
  new Map([[playerId, protection]])
);

assert.deepEqual(
  generated.generatedMarketValuationPlayerIds,
  [playerId]
);

assert.equal(generated.summary.requiresReview, 0);
assert.equal(generated.summary.executionErrors, 0);
pass("Historical WAR generates financial decision context");

for (const overrides of [
  { remainingGuaranteedSalaryMillions: -1 },
  { guaranteedSalaryProtectedOnElectionMillions: -1 },
  { remainingGuaranteedSalaryMillions: NaN },
  { guaranteedSalaryProtectedOnElectionMillions: Infinity },
]) {
  assert.throws(
    () => run(overrides),
    /Invalid deferred election contract protection/
  );
}
pass("Invalid contractual amounts rejected");

assert.throws(
  () => run({
    guaranteedSalaryProtectedOnElectionMillions: 16,
  }),
  /protection exceeds guaranteed salary/
);
pass("Excessive contractual protection rejected");

assert.equal(
  protectedElection.universe.retainedSalaryObligations![0]
    .retainedSalaryMillions,
  null
);
pass("Financial decisions preserve unresolved accounting");

assert.equal(
  protectedElection.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions
);
pass("Premature payroll adjustments prevented");

const repeated = runFinanciallyEvaluatedDeferredElectionRound(
  protectedElection.universe,
  provider,
  valuations,
  projections,
  historical,
  new Map([[playerId, protection]])
);

assert.equal(repeated.summary.evaluated, 0);
assert.equal(repeated.summary.updated, 0);
pass("Duplicate financial elections prevented");

assert.deepEqual(eligible, before);
assert.deepEqual(protection, protectionBefore);
assert.equal(historical.get(playerId), 3);
pass("Original universe and financial inputs preserved");


const protectedObligation =
  protectedElection.universe.retainedSalaryObligations![0];

assert.equal(
  protectedObligation.remainingGuaranteedSalaryMillions,
  15
);
pass("Remaining guaranteed salary recorded");

assert.equal(
  protectedObligation.totalRetainedSalaryMillions,
  15
);
assert.equal(
  protectedObligation.totalForfeitedSalaryMillions,
  0
);
pass("Fully protected salary retained");

assert.equal(
  protectedObligation.retainedSalaryMillions,
  null
);
assert.equal(
  protectedObligation.status,
  "requires-review"
);
pass("Positive retained salary awaits annual allocation");

assert.deepEqual(
  protectedElection.evaluatedObligationIds,
  [protectedObligation.id]
);
pass("Evaluated salary obligation identified");

assert.equal(partial.summary.electedFreeAgency, 1);

const partialObligation =
  partial.universe.retainedSalaryObligations![0];

assert.equal(
  partialObligation.totalRetainedSalaryMillions,
  9
);
assert.equal(
  partialObligation.totalForfeitedSalaryMillions,
  6
);
pass("Partial contractual protection recorded");

assert.equal(
  partialObligation.totalRetainedSalaryMillions! +
    partialObligation.totalForfeitedSalaryMillions!,
  partialObligation.remainingGuaranteedSalaryMillions
);
pass("Retained and forfeited salary reconcile");

const zeroObligation =
  noGuarantee.universe.retainedSalaryObligations![0];

assert.equal(
  zeroObligation.totalRetainedSalaryMillions,
  0
);
assert.equal(
  zeroObligation.totalForfeitedSalaryMillions,
  0
);
assert.equal(zeroObligation.retainedSalaryMillions, 0);
assert.equal(zeroObligation.status, "resolved");
pass("Confirmed zero guaranteed salary resolves obligation");

const fullyForfeited = run({
  remainingGuaranteedSalaryMillions: 3,
  guaranteedSalaryProtectedOnElectionMillions: 0,
});

assert.equal(
  fullyForfeited.summary.electedFreeAgency,
  1
);

const forfeitedObligation =
  fullyForfeited.universe.retainedSalaryObligations![0];

assert.equal(
  forfeitedObligation.totalRetainedSalaryMillions,
  0
);
assert.equal(
  forfeitedObligation.totalForfeitedSalaryMillions,
  3
);
assert.equal(forfeitedObligation.status, "resolved");
pass("Accepted contract forfeiture recorded");

assert.equal(
  forfeitedObligation.payrollIncludedSalaryMillions,
  null
);
pass("Unconfirmed payroll inclusion remains unknown");

assert.equal(
  fullyForfeited.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions
);
pass("Contract forfeiture avoids premature payroll adjustment");

assert.equal(
  unknown.evaluatedObligationIds.length,
  0
);
assert.equal(
  forfeiture.evaluatedObligationIds.length,
  0
);
pass("Nonexecuted decisions create no evaluated obligations");

assert.deepEqual(
  repeated.universe.retainedSalaryObligations,
  protectedElection.universe.retainedSalaryObligations
);
assert.equal(repeated.evaluatedObligationIds.length, 0);
pass("Repeated financial rounds preserve existing obligations");

const existingObligation = {
  ...structuredClone(protectedObligation),
  id: "existing-obligation",
  sourceRecordId: "older-dfa-record",
  playerId: 9999,
};

const withExisting: GMUniverse = {
  ...eligible,
  retainedSalaryObligations: [existingObligation],
};

const existingBefore = structuredClone(withExisting);

const preserved = runFinanciallyEvaluatedDeferredElectionRound(
  withExisting,
  provider,
  valuations,
  projections,
  historical,
  new Map([[playerId, protection]])
);

assert.equal(
  preserved.universe.retainedSalaryObligations!.length,
  2
);

assert.deepEqual(
  preserved.universe.retainedSalaryObligations![0],
  existingObligation
);
pass("Previously recorded salary obligations preserved");

assert.deepEqual(withExisting, existingBefore);
assert.deepEqual(eligible, before);
assert.deepEqual(protection, protectionBefore);
pass("Original universe and contractual information preserved");


function runAccounted(
  included: number | null,
  contract = protection
) {
  return runFinanciallyEvaluatedDeferredElectionRound(
    eligible,
    provider,
    valuations,
    projections,
    historical,
    new Map([[playerId, contract]]),
    new Map([[playerId, included]])
  );
}

const accounted = runAccounted(5);

assert.equal(accounted.summary.electedFreeAgency, 1);

assert.equal(
  accounted.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  5
);
pass("Confirmed deferred election payroll inclusion recorded");

assert.equal(
  accounted.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions
);
pass("Deferred election preserves existing payroll balance");

const baseline = buildRetainedPayrollBaseline(
  accounted.universe,
  teamId
);

assert.equal(
  baseline.includedRetainedSalaryMillions,
  5
);
pass("Deferred election establishes payroll baseline");

const unscheduled = reconcileTeamRetainedPayroll(
  accounted.universe,
  teamId
);

assert.equal(unscheduled.applied, false);
assert.equal(unscheduled.evaluation.canReconcile, false);
pass("Unallocated retained salary prevents adjustment");

const scheduled: GMUniverse = {
  ...accounted.universe,
  retainedSalaryObligations:
    accounted.universe.retainedSalaryObligations!.map(
      obligation => applyRetainedSalarySchedule(
        obligation,
        [
          { season: 2027, retainedSalaryMillions: 4 },
          { season: 2028, retainedSalaryMillions: 5 },
          { season: 2029, retainedSalaryMillions: 6 },
        ]
      )
    ),
};

const reconciled = reconcileTeamRetainedPayroll(
  scheduled,
  teamId
);

assert.equal(reconciled.applied, true);

assert.equal(
  reconciled.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions - 1
);
pass("Deferred retained salary reconciles against payroll");

assert.equal(
  reconciled.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  4
);
pass("Deferred salary ledger reflects reconciled payroll");

const repeatReconciliation = reconcileTeamRetainedPayroll(
  reconciled.universe,
  teamId
);

assert.equal(repeatReconciliation.applied, false);
assert.equal(repeatReconciliation.ledgerUpdated, false);
pass("Repeated deferred reconciliation prevents double counting");

const forfeitedAccounting = runAccounted(
  3,
  {
    remainingGuaranteedSalaryMillions: 3,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  }
);

const forfeitedReconciliation =
  reconcileTeamRetainedPayroll(
    forfeitedAccounting.universe,
    teamId
  );

assert.equal(forfeitedReconciliation.applied, true);

assert.equal(
  forfeitedReconciliation.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions - 3
);
pass("Confirmed forfeiture removes previously included salary");

assert.equal(
  runAccounted(0).universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  0
);
pass("Confirmed zero payroll inclusion supported");

assert.equal(
  runAccounted(null).universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  null
);
pass("Unknown payroll inclusion remains unresolved");

for (const included of [
  -1,
  NaN,
  Infinity,
  eligible.teams[0].payrollMillions + 1,
]) {
  assert.throws(
    () => runAccounted(included),
    /Invalid deferred election payroll inclusion/
  );
}
pass("Invalid payroll inclusion rejected");

const excessiveExisting = {
  ...structuredClone(protectedObligation),
  id: "existing-payroll-obligation",
  sourceRecordId: "existing-payroll-record",
  playerId: 9999,
  payrollIncludedSalaryMillions:
    eligible.teams[0].payrollMillions,
};

assert.throws(
  () => runFinanciallyEvaluatedDeferredElectionRound(
    {
      ...eligible,
      retainedSalaryObligations: [excessiveExisting],
    },
    provider,
    valuations,
    projections,
    historical,
    new Map([[playerId, protection]]),
    new Map([[playerId, 5]])
  ),
  /Combined deferred salary inclusion exceeds team payroll/
);
pass("Combined retained salary inclusion validated");

assert.deepEqual(eligible, before);
assert.deepEqual(protection, protectionBefore);
pass("Original universe and financial inputs preserved");

console.log(
  "\nFINANCIAL DEFERRED ELECTION TESTS: PASS"
);


function runFinanciallyEvaluatedDeferredElectionRound(
  ...args: Parameters<typeof productionRunFinanciallyEvaluatedDeferredElectionRound>
) {
  const universe = args[0];

  const confirmations = new Map(
    universe.players.map(player => [
      player.id,
      {
        forfeitsTerminationPay: false,
        writtenAssociationConfirmation: false,
      },
    ])
  );

  args[7] = confirmations;

  return productionRunFinanciallyEvaluatedDeferredElectionRound(...args);
}
