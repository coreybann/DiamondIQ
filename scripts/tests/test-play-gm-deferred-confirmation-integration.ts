import {
  executeDeferredOutrightElection,
} from "../../src/lib/play-gm/executeDeferredOutrightElection";
import {
  runFinanciallyEvaluatedDeferredElectionRound,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedDeferredElectionRound";
import type {
  GMDeferredElectionConfirmation,
} from "../../src/lib/play-gm/validateDeferredElectionConfirmation";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  runDynamicDeferredElectionRound as productionRunDynamicDeferredElectionRound,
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
  typeof productionRunDynamicDeferredElectionRound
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

const protections = new Map([
  [
    playerId,
    {
      remainingGuaranteedSalaryMillions: 15,
      guaranteedSalaryProtectedOnElectionMillions: 15,
    },
  ],
]);

function run(
  confirmation?: GMDeferredElectionConfirmation
) {
  return runFinanciallyEvaluatedDeferredElectionRound(
    eligible,
    provider,
    valuations,
    projections,
    new Map([[playerId, 3]]),
    protections,
    new Map([[playerId, 5]]),
    confirmation
      ? new Map([[playerId, confirmation]])
      : new Map()
  );
}

assert.throws(
  () => executeDeferredOutrightElection(
    eligible,
    playerId,
    calendar
  ),
  /Termination-pay treatment is unconfirmed/
);
pass("Direct election execution requires confirmation");

const missing = run();

assert.equal(missing.summary.requiresReview, 1);
assert.equal(missing.summary.updated, 0);
assert.equal(missing.summary.executionErrors, 0);
pass("Missing confirmation safely isolated for review");

assert.equal(
  missing.universe.players[0]
    .assignmentRights?.deferredOutrightElection?.status,
  "pending"
);
pass("Unconfirmed election preserves player rights");

assert.deepEqual(
  missing.universe.retainedSalaryObligations,
  eligible.retainedSalaryObligations
);
assert.deepEqual(
  missing.universe.transactions,
  eligible.transactions
);
pass("Unconfirmed election creates no financial transactions");

const unknown = run({
  forfeitsTerminationPay: null,
  writtenAssociationConfirmation: true,
});

assert.equal(unknown.summary.requiresReview, 1);
assert.equal(unknown.summary.updated, 0);
pass("Unknown termination-pay treatment blocks election");

const unconfirmed = run({
  forfeitsTerminationPay: true,
  writtenAssociationConfirmation: false,
});

assert.equal(unconfirmed.summary.requiresReview, 1);
assert.equal(unconfirmed.summary.updated, 0);
pass("Required written confirmation enforced");

const approved = run({
  forfeitsTerminationPay: true,
  writtenAssociationConfirmation: true,
});

assert.equal(approved.summary.electedFreeAgency, 1);
pass("Written confirmation permits eligible election");

const noForfeiture = run({
  forfeitsTerminationPay: false,
  writtenAssociationConfirmation: false,
});

assert.equal(noForfeiture.summary.electedFreeAgency, 1);
pass("Election without termination-pay forfeiture permitted");

assert.equal(
  approved.universe.retainedSalaryObligations![0]
    .totalRetainedSalaryMillions,
  15
);
pass("Confirmation preserves independent salary protection");

assert.equal(
  approved.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  5
);
pass("Confirmed election preserves payroll accounting");

assert.deepEqual(eligible, before);
pass("Original universe preserved throughout confirmation checks");

console.log(
  "\nDEFERRED CONFIRMATION INTEGRATION TESTS: PASS"
);
