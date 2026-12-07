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

const round = runFinanciallyEvaluatedOutrightResolutionRound(
  universe,
  valuations,
  projections,
  historical,
  protections,
  payrollInclusion,
  147
);

assert.equal(round.summary.awaitingGMAction, 1);
pass("Human GM decision remains pending");

assert.equal(round.summary.executed, 1);
assert.equal(round.summary.executionErrors, 0);
pass("AI transaction executes alongside protected human team");

assert.equal(round.summary.electedFreeAgency, 1);
pass("AI player free agency election completed");

assert.deepEqual(
  round.universe.players.find(p => p.id === 100),
  before.players[0]
);
pass("Human player remains unchanged");

assert.deepEqual(
  round.universe.teams.find(t => t.id === 147),
  before.teams[0]
);
pass("Human roster and payroll remain unchanged");

assert.deepEqual(
  round.universe.dfaRecords!.find(r => r.id === "dfa-1"),
  before.dfaRecords![0]
);
pass("Human DFA record remains unresolved");

const aiPlayer = round.universe.players.find(
  p => p.id === 200
)!;

assert.equal(aiPlayer.organizationId, null);
assert.equal(aiPlayer.rosterStatus, "free-agent");
pass("AI player successfully enters free agency");

const aiTeam = round.universe.teams.find(
  t => t.id === 111
)!;

assert.equal(aiTeam.playerIds.includes(200), false);
pass("AI organization membership correctly updated");

const obligations =
  round.universe.retainedSalaryObligations ?? [];

assert.equal(obligations.length, 1);
assert.equal(obligations[0].playerId, 200);
assert.equal(obligations[0].teamId, 111);
assert.equal(obligations[0].totalRetainedSalaryMillions, 12);
pass("Retained salary assigned only to AI organization");

assert.equal(
  obligations[0].payrollIncludedSalaryMillions,
  1.5
);
pass("AI payroll inclusion correctly recorded");

assert.equal(round.universe.transactions.length, 1);
pass("Only AI transaction recorded");

const repeated =
  runFinanciallyEvaluatedOutrightResolutionRound(
    round.universe,
    valuations,
    projections,
    historical,
    protections,
    payrollInclusion,
    147
  );

assert.equal(repeated.summary.executed, 0);
assert.equal(repeated.summary.awaitingGMAction, 1);
assert.deepEqual(repeated.universe, round.universe);
pass("Repeated round prevents duplicate transactions");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nHUMAN FINANCIAL OUTRIGHT INTEGRATION TESTS: PASS");
