import {
  runAIWaiverPlacementRound,
} from "../../src/lib/play-gm/runAIWaiverPlacementRound";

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
  record.status = "pending";
  record.waiverStartDate = null;
  record.waiverDeadline = null;
}

const pendingBefore = structuredClone(pending);


const finalDay = runAIWaiverPlacementRound(
  {
    ...pending,
    currentDate: "2026-11-18",
  },
  147
);

assert.equal(finalDay.summary.placedOnWaivers, 1);
pass("AI can place player on final permissible day");

const late = runAIWaiverPlacementRound(
  {
    ...pending,
    currentDate: "2026-11-19",
  },
  147
);

assert.equal(late.summary.placedOnWaivers, 0);
assert.equal(late.summary.alternativeResolutionRequired, 1);
pass("Late AI placement requires alternative resolution");

assert.equal(late.summary.executionErrors, 0);
pass("Expected timing restriction is not an execution error");

assert.equal(late.summary.awaitingGMAction, 1);
pass("Human GM authority remains protected");

assert.equal(
  late.universe.dfaRecords!.find(
    record => record.id === "dfa-2"
  )!.status,
  "pending"
);
pass("Unresolved AI DFA record preserved");

assert.deepEqual(
  late.universe.transactions,
  pending.transactions
);
pass("No invalid waiver transaction created");

const insufficient = structuredClone(pending);

const record = insufficient.dfaRecords!.find(
  record => record.id === "dfa-2"
)!;

record.designationDate = "2026-11-18";
record.resolutionDeadline = "2026-11-19";

const impossible = runAIWaiverPlacementRound(
  insufficient,
  147
);

assert.equal(
  impossible.summary.alternativeResolutionRequired,
  1
);
pass("Insufficient waiver window correctly identified");

assert.deepEqual(pending, pendingBefore);
assert.deepEqual(universe, before);
pass("Original universes preserved");

console.log("\nAI WAIVER AVAILABILITY TESTS: PASS");
