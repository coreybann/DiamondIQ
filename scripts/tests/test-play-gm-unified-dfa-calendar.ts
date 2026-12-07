import {
  runDailyDFAResolution,
} from "../../src/lib/play-gm/runDailyDFAResolution";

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



const pending = structuredClone(universe);

for (const record of pending.dfaRecords!) {
  record.status = "on-waivers";
}

const pendingBefore = structuredClone(pending);

function run(input: GMUniverse) {
  return runDailyDFAResolution(
    input,
    147,
    "2027-04-01",
    ["2026-03-25", "2027-04-01"],
    valuations,
    projections,
    historical,
    protections,
    payrollInclusion
  );
}


const mixed = structuredClone(pending);

mixed.dfaRecords![0].status = "pending";
mixed.dfaRecords![0].waiverStartDate = null;
mixed.dfaRecords![0].waiverDeadline = null;

mixed.currentDate = "2026-11-17";

const mixedBefore = structuredClone(mixed);

const daily = run(mixed);

assert.equal(
  daily.humanDecisionsAfter.summary.pendingDFAResolution,
  1
);
pass("Pending human designation included in daily monitoring");

assert.equal(daily.summary.humanDecisionsPending, 1);
pass("Unified human decision count correctly reported");

assert.equal(daily.canAdvanceToNextDay, true);
pass("Future designation deadline permits advancement");

assert.equal(daily.summary.outrightTransactionsExecuted, 1);
pass("AI processing continues alongside pending human decision");

const deadline = run({
  ...mixed,
  currentDate: "2026-11-18",
});

assert.equal(deadline.canAdvanceToNextDay, false);
assert.equal(deadline.requiresHumanAttention, true);
pass("Pending human designation deadline blocks advancement");

assert.equal(
  deadline.nextDayAdvancement.safeTargetDate,
  "2026-11-18"
);
pass("Calendar stops at human designation deadline");

assert.equal(
  deadline.humanDecisionsAfter.decisions[0].actionDeadline,
  "2026-11-18"
);
assert.equal(
  deadline.humanDecisionsAfter.decisions[0].resolutionDeadline,
  "2026-11-21"
);
pass("Calendar stops before final DFA resolution deadline");

assert.equal(
  deadline.humanDecisionsAfter.decisions[0]
    .latestWaiverPlacementDate,
  "2026-11-18"
);
pass("Latest permissible waiver placement date exposed");


const overdue = run({
  ...mixed,
  currentDate: "2026-11-19",
});

assert.equal(overdue.canAdvanceToNextDay, false);
assert.equal(overdue.humanDecisionsAfter.summary.overdue, 1);
pass("Overdue human designation prevents further advancement");

assert.deepEqual(
  daily.universe.dfaRecords!.find(r => r.id === "dfa-1"),
  mixed.dfaRecords![0]
);
pass("Human transaction authority preserved");

assert.deepEqual(mixed, mixedBefore);
assert.deepEqual(pending, pendingBefore);
assert.deepEqual(universe, before);
pass("Original universes preserved");

console.log("\nUNIFIED DFA CALENDAR TESTS: PASS");
