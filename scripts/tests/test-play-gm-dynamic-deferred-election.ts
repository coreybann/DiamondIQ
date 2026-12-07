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
const valuationsBefore = structuredClone(valuations);

const elected = runDynamicDeferredElectionRound(
  eligible,
  provider,
  valuations,
  projections,
  risk
);

assert.equal(elected.summary.electedFreeAgency, 1);
assert.equal(elected.summary.executionErrors, 0);
pass("Dynamic market context enables deferred election");

assert.equal(
  elected.universe.players[0].rosterStatus,
  "free-agent"
);
pass("Dynamic player decision executes transaction");

assert.equal(
  elected.universe.retainedSalaryObligations!.length,
  1
);
pass("Dynamic election creates retained salary obligation");

const protectedPlayer = runDynamicDeferredElectionRound(
  eligible,
  provider,
  valuations,
  projections,
  new Map([[playerId, 4.5]])
);

assert.equal(protectedPlayer.summary.remained, 1);
assert.equal(protectedPlayer.summary.updated, 0);
pass("Financial exposure influences dynamic decisions");

const unknownRisk = runDynamicDeferredElectionRound(
  eligible,
  provider,
  valuations,
  projections
);

assert.equal(unknownRisk.summary.requiresReview, 1);
assert.equal(unknownRisk.summary.updated, 0);
pass("Unknown salary exposure prevents automatic election");

const missingMarket = runDynamicDeferredElectionRound(
  eligible,
  provider,
  [],
  projections,
  risk
);

assert.equal(missingMarket.summary.requiresReview, 1);
assert.equal(missingMarket.summary.updated, 0);
pass("Missing market valuation prevents unsupported election");

const weakerMarket = runDynamicDeferredElectionRound(
  eligible,
  provider,
  valuations.map(entry => ({
    ...entry,
    projectedWar: 0.1,
  })),
  projections,
  risk
);

assert.equal(weakerMarket.summary.remained, 1);
pass("Projected performance influences dynamic decisions");

const shallowRoster = structuredClone(eligible);

shallowRoster.players = shallowRoster.players.filter(
  player => player.id === playerId
);

shallowRoster.teams[0].playerIds = [playerId];

const strongerReturn = runDynamicDeferredElectionRound(
  shallowRoster,
  provider,
  valuations,
  projections,
  risk
);

assert.equal(strongerReturn.summary.remained, 1);
pass("Organization roster depth influences player decisions");

const missingCalendar = runDynamicDeferredElectionRound(
  eligible,
  () => null,
  valuations,
  projections,
  risk
);

assert.equal(missingCalendar.summary.requiresReview, 1);
assert.equal(missingCalendar.summary.updated, 0);
pass("Missing calendar prevents dynamic election");

const repeated = runDynamicDeferredElectionRound(
  elected.universe,
  provider,
  valuations,
  projections,
  risk
);

assert.equal(repeated.summary.evaluated, 0);
assert.equal(repeated.summary.updated, 0);
pass("Dynamic elections cannot execute twice");

assert.deepEqual(eligible, before);
assert.deepEqual(valuations, valuationsBefore);
assert.equal(risk.get(playerId), 0);
pass("Original universe and market inputs preserved");

console.log(
  "\nDYNAMIC DEFERRED ELECTION TESTS: PASS"
);


function runDynamicDeferredElectionRound(
  ...args: Parameters<typeof productionRunDynamicDeferredElectionRound>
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

  args[6] = confirmations;

  return productionRunDynamicDeferredElectionRound(...args);
}
