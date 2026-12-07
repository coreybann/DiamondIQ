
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

const market = evaluateFranchisePlayerMarket(
  league, strengths, input
);

assert.equal(market.teamsEvaluated, 30);

console.log("Complete league market evaluated: PASS");

assert.equal(market.pendingOfferCount, 2);
assert.equal(market.rankedOffers.length, 2);

console.log("Human and AI pending offers included: PASS");

assert.equal(
  market.preferredOffer?.offerId,
  "ai-offer"
);

console.log("Preferred contract identified: PASS");

assert.equal(
  market.contextByTeam.get(111)?.familiarityScore,
  90
);

console.log("Former organization preference incorporated: PASS");

assert.ok(
  market.contextByTeam.get(111)!.competitivenessScore >
  market.contextByTeam.get(147)!.competitivenessScore
);

console.log("Roster competitiveness incorporated: PASS");

assert.ok(
  market.contextByTeam.get(111)!.playingTimeScore >
  market.contextByTeam.get(147)!.playingTimeScore
);

console.log("Playing-time opportunities incorporated: PASS");

const noOffers = evaluateFranchisePlayerMarket(
  { ...league, contractOffers: [] },
  strengths,
  input
);

assert.equal(noOffers.preferredOffer, null);
assert.equal(noOffers.pendingOfferCount, 0);

console.log("Market without pending offers handled: PASS");

assert.throws(() =>
  evaluateFranchisePlayerMarket(
    league, strengths.slice(1), input
  )
);

console.log("Incomplete league data rejected: PASS");

assert.throws(() =>
  evaluateFranchisePlayerMarket(
    league,
    strengths,
    { ...input, playerId: 999999 }
  )
);

console.log("Unknown free agent rejected: PASS");

assert.deepEqual(league, leagueBefore);

console.log("Original franchise universe unchanged: PASS");

console.log("FRANCHISE PLAYER MARKET TESTS: PASS");
