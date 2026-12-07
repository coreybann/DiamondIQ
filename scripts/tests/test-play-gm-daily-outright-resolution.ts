import {
  runDailyOutrightResolution,
} from "../../src/lib/play-gm/runDailyOutrightResolution";

import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import type {
  GMOutrightContractProtection,
} from "../../src/lib/play-gm/evaluateOutrightSalaryExposure";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedOutrightResolutionRound";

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

universe.teams.push({
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
  playerIds: [200],
  payrollMillions: 150,
  payrollKnown: true,
});

universe.players.push({
  ...structuredClone(universe.players[0]),
  id: 200,
  name: "AI Test Player",
  organizationId: 111,
});

universe.players[1]
  .assignmentRights!.majorLeagueServiceDays = 860;

universe.dfaRecords!.push({
  ...structuredClone(universe.dfaRecords![0]),
  id: "dfa-2",
  playerId: 200,
  teamId: 111,
});

// Provide realistic positional competition for the AI player.
for (let i = 0; i < 4; i++) {
  const id = 300 + i;

  universe.players.push({
    ...structuredClone(universe.players[1]),
    id,
    name: `Boston Depth Player ${i + 1}`,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  universe.teams.find(
    team => team.id === 111
  )!.playerIds.push(id);
}

const before = structuredClone(universe);

const projections = new Map<number, PlayerWarProjection>([
  [200, {
    playerId: 200,
    projectedWar: 1.5,
    season: 2027,
  }],
]);

const historical = new Map([[200, 3]]);

const baseValuation = evaluateFreeAgentValue(
  {
    playerId: 200,
    age: 25,
    position: "SS",
    war2025_2026: 3,
  },
  projections
);

const valuations = [{
  ...baseValuation,
  marketContract: {
    ...baseValuation.marketContract,
    years: 3,
    aavMillions: 8,
  },
}];

const protections =
  new Map<number, GMOutrightContractProtection>([
    [200, {
      remainingGuaranteedSalaryMillions: 12,
      guaranteedSalaryProtectedOnElectionMillions: 12,
    }],
  ]);

const payrollInclusion = new Map([[200, 1.5]]);


function run(input: GMUniverse) {
  return runDailyOutrightResolution(
    input,
    147,
    valuations,
    projections,
    historical,
    protections,
    payrollInclusion
  );
}

const daily = run(universe);

assert.equal(daily.processedDate, universe.currentDate);
pass("Correct simulation date processed");

assert.equal(daily.summary.executed, 1);
assert.equal(daily.summary.electedFreeAgency, 1);
pass("Daily AI transaction successfully executed");

assert.equal(daily.summary.awaitingGMAction, 1);
pass("Human GM decision protected");

assert.equal(daily.humanDecisionsBefore.summary.total, 1);
assert.equal(daily.humanDecisionsAfter.summary.total, 1);
pass("Human decision queue preserved");

assert.equal(daily.canAdvanceToNextDay, true);
assert.equal(daily.requiresHumanAttention, false);
pass("Future deadline permits next-day advancement");

assert.equal(daily.requiresAIReview, false);
pass("Successful AI processing requires no review");

assert.equal(
  daily.universe.currentDate,
  universe.currentDate
);
pass("Daily processing does not advance calendar automatically");

const deadline = run({
  ...universe,
  currentDate: "2026-11-21",
});

assert.equal(deadline.requiresHumanAttention, true);
assert.equal(deadline.canAdvanceToNextDay, false);
pass("Same-day human deadline blocks next-day advancement");

assert.equal(deadline.summary.executed, 1);
pass("AI transactions continue on human deadline day");

const overdue = run({
  ...universe,
  currentDate: "2026-11-22",
});

assert.equal(overdue.canAdvanceToNextDay, false);
assert.equal(overdue.requiresHumanAttention, true);
assert.equal(overdue.requiresAIReview, true);
pass("Overdue human and AI decisions flagged");

const repeated = run(daily.universe);

assert.equal(repeated.summary.executed, 0);
assert.deepEqual(repeated.universe, daily.universe);
pass("Repeated daily processing prevents duplicate transactions");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nDAILY OUTRIGHT RESOLUTION TESTS: PASS");
