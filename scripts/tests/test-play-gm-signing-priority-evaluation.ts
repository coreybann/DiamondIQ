import { evaluatePlayerSigningPriority } from "../../src/lib/play-gm/evaluatePlayerSigningPriority";

import { executeAIPlayerSigning } from "../../src/lib/play-gm/executeAIPlayerSigning";

import { evaluateAISigningEligibility } from "../../src/lib/play-gm/evaluateAISigningEligibility";

import { acceptAndSignFreeAgent } from "../../src/lib/play-gm/acceptAndSignFreeAgent";

import { generateAINegotiationCooldown } from "../../src/lib/play-gm/generateAINegotiationCooldown";
import { runAILeagueNegotiationRound } from "../../src/lib/play-gm/runAILeagueNegotiationRound";
import { negotiateAIContractOffer } from "../../src/lib/play-gm/negotiateAIContractOffer";
import { submitContractOffer } from "../../src/lib/play-gm/submitContractOffer";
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


universe.teams.push({
  ...structuredClone(universe.teams[0]),
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
});

const initial = submitRankedAIContractOffer(
  universe, 111, 147, target
);

assert.ok(initial.offer);

const input = {
  marketAnnualSalaryMillions: 20,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


const competing = submitContractOffer(
  initial.universe, 100, 111, 3, 21
);


const signingUniverse = {
  ...competing.universe,
  currentDate: "2027-01-10",
};

const signingBefore = structuredClone(signingUniverse);



const readyUniverse = {
  ...signingUniverse,
  currentDate: "2027-02-28",
};

const readyBefore = structuredClone(readyUniverse);

const aiPreferredContext = new Map([
  [147, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
  [111, {
    playingTimeScore: 20,
    competitivenessScore: 20,
    familiarityScore: 20,
  }],
]);

const executionInput = {
  playerId: 100,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  projectedWar: 5,
  needScore: 95,
  contextByTeam: aiPreferredContext,
};


const evaluated = evaluatePlayerSigningPriority(
  readyUniverse,
  executionInput
);

assert.equal(evaluated.playerId, 100);
assert.equal(evaluated.preferredOffer?.teamId, 147);
assert.equal(evaluated.pendingOfferCount, 2);

console.log("Signing priority identifies current preferred contract: PASS");

assert.equal(evaluated.readyToSign, true);
assert.equal(evaluated.decision.decision, "accept");

console.log("Player acceptance readiness correctly identified: PASS");

assert.ok(evaluated.priority);
assert.ok(evaluated.priorityScore > 0);
assert.ok(evaluated.priorityScore <= 100);

console.log("Valid signing priority score generated: PASS");

assert.equal(
  evaluated.priority.meetsAcceptanceThreshold,
  true
);

console.log("Individual acceptance threshold incorporated: PASS");

const earlyPriority = evaluatePlayerSigningPriority(
  competing.universe,
  executionInput
);

assert.equal(earlyPriority.readyToSign, false);
assert.equal(earlyPriority.decision.decision, "wait");

assert.ok(
  earlyPriority.priorityScore <
    evaluated.priorityScore
);

console.log("Early negotiations receive lower signing priority: PASS");

const strongerUniverse = structuredClone(readyUniverse);

const strongerOffer = strongerUniverse.contractOffers!.find(
  offer => offer.id === initial.offer.id
)!;

strongerOffer.annualSalaryMillions = 25;
strongerOffer.totalValueMillions =
  strongerOffer.years * 25;

const strongerPriority = evaluatePlayerSigningPriority(
  strongerUniverse,
  executionInput
);

assert.ok(
  strongerPriority.priorityScore >
    evaluated.priorityScore
);

console.log("Improved contract terms increase signing priority: PASS");

const singleOffer = {
  ...readyUniverse,
  contractOffers: readyUniverse.contractOffers!.filter(
    offer => offer.id === initial.offer.id
  ),
};

const singlePriority = evaluatePlayerSigningPriority(
  singleOffer,
  executionInput
);

assert.equal(singlePriority.pendingOfferCount, 1);

assert.ok(
  singlePriority.priorityScore <
    evaluated.priorityScore
);

console.log("Current market competition influences signing priority: PASS");

const humanContext = new Map([
  [147, {
    playingTimeScore: 20,
    competitivenessScore: 20,
    familiarityScore: 20,
  }],
  [111, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
]);

const humanPriority = evaluatePlayerSigningPriority(
  readyUniverse,
  {
    ...executionInput,
    contextByTeam: humanContext,
  }
);

assert.equal(
  humanPriority.preferredOffer?.teamId,
  111
);

console.log("Updated team preferences reflected in signing priority: PASS");

const noOffers = evaluatePlayerSigningPriority(
  {
    ...readyUniverse,
    contractOffers: [],
  },
  executionInput
);

assert.equal(noOffers.preferredOffer, null);
assert.equal(noOffers.priority, null);
assert.equal(noOffers.priorityScore, 0);
assert.equal(noOffers.readyToSign, false);

console.log("Players without offers receive zero signing priority: PASS");

assert.throws(() =>
  evaluatePlayerSigningPriority(
    readyUniverse,
    {
      ...executionInput,
      playerId: 999999,
    }
  )
);

console.log("Invalid signing priority player rejected: PASS");

assert.deepEqual(
  evaluatePlayerSigningPriority(
    readyUniverse,
    executionInput
  ),
  evaluated
);

console.log("Signing priority evaluations are deterministic: PASS");

assert.deepEqual(readyUniverse, readyBefore);
assert.deepEqual(signingUniverse, signingBefore);

console.log("Signing priority evaluation preserves original universe: PASS");

console.log("\nSIGNING PRIORITY COMPARISON");

console.table([
  {
    scenario: "Early negotiations",
    priority: earlyPriority.priorityScore,
    ready: earlyPriority.readyToSign,
  },
  {
    scenario: "Current preferred offer",
    priority: evaluated.priorityScore,
    ready: evaluated.readyToSign,
  },
  {
    scenario: "Improved contract",
    priority: strongerPriority.priorityScore,
    ready: strongerPriority.readyToSign,
  },
  {
    scenario: "Single offer",
    priority: singlePriority.priorityScore,
    ready: singlePriority.readyToSign,
  },
]);

console.log("\nSIGNING PRIORITY EVALUATION TESTS: PASS");
