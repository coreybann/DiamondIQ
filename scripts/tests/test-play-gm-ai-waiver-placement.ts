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

const round = runAIWaiverPlacementRound(
  pending,
  147
);

assert.equal(round.summary.evaluated, 2);
pass("Both pending DFA records evaluated");

assert.equal(round.summary.placedOnWaivers, 1);
assert.equal(round.summary.executionErrors, 0);
pass("AI player automatically placed on waivers");

assert.equal(round.summary.awaitingGMAction, 1);
pass("Human GM transaction authority preserved");

const aiRecord = round.universe.dfaRecords!.find(
  r => r.id === "dfa-2"
)!;

assert.equal(aiRecord.status, "on-waivers");
assert.equal(aiRecord.waiverStartDate, pending.currentDate);
assert.ok(aiRecord.waiverDeadline);
pass("AI waiver dates correctly established");

assert.deepEqual(
  round.universe.dfaRecords!.find(r => r.id === "dfa-1"),
  pending.dfaRecords![0]
);
pass("Human DFA record remains unchanged");

assert.deepEqual(
  round.universe.teams,
  pending.teams
);
pass("Waiver placement preserves ownership and payroll");

assert.equal(
  round.universe.transactions.length,
  pending.transactions.length + 1
);
pass("AI waiver placement transaction recorded");

const alternate = runAIWaiverPlacementRound(
  pending,
  111
);

assert.equal(alternate.summary.placedOnWaivers, 1);
assert.equal(
  alternate.universe.dfaRecords!.find(
    r => r.id === "dfa-1"
  )!.status,
  "on-waivers"
);
assert.equal(
  alternate.universe.dfaRecords!.find(
    r => r.id === "dfa-2"
  )!.status,
  "pending"
);
pass("Human protection follows selected franchise");

const expired = runAIWaiverPlacementRound(
  {
    ...pending,
    currentDate: "2026-11-22",
  },
  147
);

assert.equal(expired.summary.deadlineExpired, 2);
assert.equal(expired.summary.placedOnWaivers, 0);
pass("Expired DFA deadlines prevent automatic placement");

const repeated = runAIWaiverPlacementRound(
  round.universe,
  147
);

assert.equal(repeated.summary.placedOnWaivers, 0);
assert.deepEqual(repeated.universe, round.universe);
pass("Repeated processing prevents duplicate waiver placement");

const empty = runAIWaiverPlacementRound(
  {
    ...pending,
    dfaRecords: [],
  },
  147
);

assert.equal(empty.summary.evaluated, 0);
pass("Empty DFA queue supported");

assert.throws(
  () => runAIWaiverPlacementRound(pending, 9999),
  /Invalid human-controlled team/
);
pass("Invalid human franchise rejected");

assert.throws(
  () => runAIWaiverPlacementRound(
    {
      ...pending,
      dfaRecords: [
        ...pending.dfaRecords!,
        structuredClone(pending.dfaRecords![0]),
      ],
    },
    147
  ),
  /Duplicate DFA record identifiers/
);
pass("Duplicate DFA records rejected");

assert.deepEqual(pending, pendingBefore);
assert.deepEqual(universe, before);
pass("Original universes preserved");

console.log("\nAI WAIVER PLACEMENT TESTS: PASS");
