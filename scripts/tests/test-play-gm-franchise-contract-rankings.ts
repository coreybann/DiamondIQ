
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

const ranked = rankFranchisePlayerOffers(
  testUniverse, 100, 3, 20, context
);

assert.equal(ranked.length, 2);
assert.equal(ranked[0].offerId, "ai-offer");

console.log("Human and AI offers ranked together: PASS");

assert.equal(ranked[1].offerId, "human-offer");

console.log("Nonfinancial preferences influence franchise rankings: PASS");

const rejected: GMUniverse = {
  ...testUniverse,
  contractOffers: [
    humanOffer,
    { ...aiOffer, status: "rejected" },
  ],
};

assert.equal(
  rankFranchisePlayerOffers(
    rejected, 100, 3, 20, context
  ).length,
  1
);

console.log("Resolved offers excluded: PASS");

assert.deepEqual(
  rankFranchisePlayerOffers(
    { ...testUniverse, contractOffers: [] },
    100, 3, 20, context
  ),
  []
);

console.log("No pending offers handled: PASS");

assert.throws(() =>
  rankFranchisePlayerOffers(
    testUniverse, 100, 3, 20, new Map()
  )
);

console.log("Missing preference context rejected: PASS");

assert.throws(() =>
  rankFranchisePlayerOffers(
    testUniverse, 999999, 3, 20, context
  )
);

console.log("Unknown player rejected: PASS");

const snapshot = structuredClone(testUniverse);

rankFranchisePlayerOffers(
  testUniverse, 100, 3, 20, context
);

assert.deepEqual(testUniverse, snapshot);

console.log("Franchise universe unchanged: PASS");

console.log("\\nFRANCHISE CONTRACT RANKING TESTS: PASS");
