
import { evaluateLeaguePlayerMarkets } from "../../src/lib/play-gm/evaluateLeaguePlayerMarkets";
import { evaluateLeaguePlayerDecisions } from "../../src/lib/play-gm/evaluateLeaguePlayerDecisions";


import { evaluateFranchisePlayerDecision } from "../../src/lib/play-gm/evaluateFranchisePlayerDecision";


import { resolveFormerTeamId } from "../../src/lib/play-gm/resolveFormerTeamId";
import { evaluateValuedPlayerMarket } from "../../src/lib/play-gm/evaluateValuedPlayerMarket";
import type { FreeAgentValuation } from "../../src/lib/play-gm/evaluateFreeAgentValue";


import { evaluateFranchisePlayerMarket } from "../../src/lib/play-gm/evaluateFranchisePlayerMarket";
import type { TeamPositionStrength } from "../../src/lib/play-gm/evaluateTeamPositionStrength";


import { rankFranchisePlayerOffers } from "../../src/lib/play-gm/rankFranchisePlayerOffers";

import assert from "node:assert/strict";
import { submitRankedAIContractOffer } from "../../src/lib/play-gm/submitRankedAIContractOffer";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  schemaVersion: 1,
  initializedAt: "2026-11-30T00:00:00Z",
  startingDate: "2026-11-30",
  currentDate: "2026-11-30",
  season: 2027,
  transactions: [],
  contractOffers: [],
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 290,
    payrollKnown: true,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 300,
      targetPayrollMillions: 303.15,
      flexiblePayrollMillions: 333.46,
      exceptionalPayrollMillions: 363.78,
    },
  }],
  players: [{
    id: 100,
    name: "Test Free Agent",
    age: 28,
    position: "SP",
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Free Agent",
  }],
  freeAgentCandidates: [{
    playerId: 100,
    playerName: "Test Free Agent",
    availability: "available",
    evidence: [],
  }],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const target = {
  playerId: 100,
  marketAnnualSalaryMillions: 20,
  marketYears: 3,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


const humanOffer = {
  id: "human-offer",
  playerId: 100,
  teamId: 147,
  years: 3,
  annualSalaryMillions: 20,
  totalValueMillions: 60,
  status: "pending" as const,
  createdDate: universe.currentDate,
  resolvedDate: null,
};

const aiOffer = {
  ...humanOffer,
  id: "ai-offer",
  teamId: 111,
  annualSalaryMillions: 19,
  totalValueMillions: 57,
};

const testUniverse: GMUniverse = {
  ...universe,
  teams: [
    ...universe.teams,
    {
      ...universe.teams[0],
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
    },
  ],
  contractOffers: [humanOffer, aiOffer],
};

const context = new Map([
  [
    147,
    {
      playingTimeScore: 50,
      competitivenessScore: 50,
      familiarityScore: 50,
    },
  ],
  [
    111,
    {
      playingTimeScore: 100,
      competitivenessScore: 100,
      familiarityScore: 90,
    },
  ],
]);


const teamIds = [
  108, 109, 110, 111, 112, 113,
  114, 115, 116, 117, 118, 119,
  120, 121, 133, 134, 135, 136,
  137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

const league: GMUniverse = {
  ...testUniverse,
  teams: teamIds.map((id) => ({
    ...testUniverse.teams[0],
    id,
    name: `Team ${id}`,
    playerIds: [],
  })),
};

const strengths: TeamPositionStrength[] =
  teamIds.map((teamId) => ({
    teamId,
    teamName: `Team ${teamId}`,
    totalProjectedWar: teamId === 111 ? 52 : 35,
    positions: [
      {
        position: "SP",
        playerCount: teamId === 111 ? 2 : 5,
        projectedWar: teamId === 111 ? 2 : 15,
        missingProjections: 0,
      },
      {
        position: "OF",
        playerCount: 3,
        projectedWar: teamId === 111 ? 50 : 20,
        missingProjections: 0,
      },
    ],
  }));

const input = {
  playerId: 100,
  projectedWar: 3,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  formerTeamId: 111,
};

const leagueBefore = structuredClone(league);


const valuedLeague: GMUniverse = {
  ...league,
  teams: league.teams.map((team) =>
    team.id === 111
      ? {
          ...team,
          name: "Boston Red Sox",
          abbreviation: "BOS",
        }
      : team.id === 147
        ? {
            ...team,
            name: "New York Yankees",
            abbreviation: "NYY",
          }
        : team
  ),
  freeAgentCandidates: (
    league.freeAgentCandidates ?? []
  ).map((candidate) => ({
    ...candidate,
    formerTeam: "Boston Red Sox",
  })),
};

assert.equal(
  resolveFormerTeamId(valuedLeague, "Boston Red Sox"),
  111
);

assert.equal(
  resolveFormerTeamId(valuedLeague, "BOS"),
  111
);

console.log("Full team names and abbreviations resolved: PASS");

assert.equal(
  resolveFormerTeamId(valuedLeague, " boston red sox "),
  111
);

console.log("Team names normalized: PASS");

assert.equal(
  resolveFormerTeamId(valuedLeague, "Unknown Team"),
  null
);

assert.equal(
  resolveFormerTeamId(valuedLeague, null),
  null
);

console.log("Unknown former organizations handled: PASS");

const valuation = {
  playerId: 100,
  projectedWar: 3,
  marketContract: {
    years: 3,
    aavMillions: 20,
    totalMillions: 60,
    averageWar: 3,
  },
} as FreeAgentValuation;

const valuedBefore = structuredClone(valuedLeague);


const decisionLeague: GMUniverse = {
  ...valuedLeague,
  currentDate: "2026-12-01",
  contractOffers: (
    valuedLeague.contractOffers ?? []
  ).map((offer) => ({
    ...offer,
    createdDate: "2026-12-01",
  })),
};

const decisionBefore = structuredClone(decisionLeague);


const markets = evaluateLeaguePlayerMarkets(
  decisionLeague,
  strengths,
  [valuation]
);

const initial = evaluateLeaguePlayerDecisions(
  decisionLeague,
  markets
);

assert.equal(initial.playersWithOffers, 1);
assert.equal(initial.evaluatedPlayerCount, 1);
assert.equal(initial.waitingCount, 1);
assert.equal(initial.acceptanceCount, 0);
assert.equal(initial.negotiationCount, 0);
assert.equal(initial.rejectionCount, 0);

console.log("Initial league decisions evaluated: PASS");

const laterLeague: GMUniverse = {
  ...decisionLeague,
  currentDate: "2027-02-15",
};

const laterMarkets = evaluateLeaguePlayerMarkets(
  laterLeague,
  strengths,
  [valuation]
);

const later = evaluateLeaguePlayerDecisions(
  laterLeague,
  laterMarkets
);

assert.equal(later.currentDate, "2027-02-15");

assert.equal(
  later.decisions[0].timing.stage,
  "extended-negotiations"
);

assert.ok(
  later.decisions[0].thresholds.acceptanceScore <
  initial.decisions[0].thresholds.acceptanceScore
);

console.log("League decisions follow simulated calendar: PASS");

for (const result of [initial, later]) {
  assert.equal(
    result.acceptanceCount +
    result.negotiationCount +
    result.rejectionCount +
    result.waitingCount,
    result.evaluatedPlayerCount
  );
}

console.log("Decision categories reconcile correctly: PASS");

assert.equal(
  later.decisions[0].preferredOfferId,
  laterMarkets.markets[0].preferredOffer?.offerId
);

console.log("Preferred contracts preserved: PASS");

const missingMarkets = evaluateLeaguePlayerMarkets(
  decisionLeague,
  strengths,
  []
);

const missing = evaluateLeaguePlayerDecisions(
  decisionLeague,
  missingMarkets
);

assert.equal(missing.skippedPlayerCount, 1);
assert.equal(missing.evaluatedPlayerCount, 0);
assert.equal(missing.skipped[0].playerId, 100);

console.log("Missing valuations reported correctly: PASS");

const emptyLeague: GMUniverse = {
  ...decisionLeague,
  contractOffers: [],
};

const empty = evaluateLeaguePlayerDecisions(
  emptyLeague,
  evaluateLeaguePlayerMarkets(
    emptyLeague,
    strengths,
    [valuation]
  )
);

assert.equal(empty.playersWithOffers, 0);
assert.equal(empty.evaluatedPlayerCount, 0);
assert.equal(empty.acceptanceCount, 0);

console.log("Empty league market handled: PASS");

assert.throws(() =>
  evaluateLeaguePlayerDecisions(
    decisionLeague,
    {
      ...markets,
      markets: [
        ...markets.markets,
        ...markets.markets,
      ],
    }
  )
);

console.log("Duplicate player decisions prevented: PASS");

assert.deepEqual(
  initial,
  evaluateLeaguePlayerDecisions(
    decisionLeague,
    markets
  )
);

console.log("League decisions deterministic: PASS");

assert.deepEqual(decisionLeague, decisionBefore);

console.log("Original franchise universe unchanged: PASS");

console.log("LEAGUE PLAYER DECISION TESTS: PASS");
