import { generateAIBiddingStrategy } from "../../src/lib/play-gm/generateAIBiddingStrategy";
import { evaluateAIBiddingFlexibility } from "../../src/lib/play-gm/evaluateAIBiddingFlexibility";
import { generateAINegotiationCooldown } from "../../src/lib/play-gm/generateAINegotiationCooldown";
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

const cooldownDays = generateAINegotiationCooldown(
  initial.offer.teamId,
  initial.offer.playerId
);

function advanceDays(
  source: GMUniverse,
  days: number
): GMUniverse {
  const date = new Date(
    source.currentDate + "T00:00:00.000Z"
  );

  date.setUTCDate(date.getUTCDate() + days);

  return {
    ...source,
    currentDate: date.toISOString().slice(0, 10),
  };
}

const readyUniverse = advanceDays(
  initial.universe,
  cooldownDays
);

const alone = negotiateAIContractOffer(
  readyUniverse, 111, initial.offer.id, input
);

assert.equal(alone.revised, false);
assert.equal(alone.proposal, null);

console.log("No competition prevents unnecessary bidding: PASS");

const competing = submitContractOffer(
  initial.universe, 100, 111, 3, 21
);

const immediate = negotiateAIContractOffer(
  competing.universe, 111, initial.offer.id, input
);

assert.equal(immediate.revised, false);
assert.equal(immediate.proposal, null);
assert.match(immediate.reason, /cooldown/i);
assert.deepEqual(immediate.offer, initial.offer);

console.log("Immediate competitive counteroffer blocked: PASS");

const eligibleUniverse = advanceDays(
  competing.universe,
  cooldownDays
);

const beforeNegotiation = structuredClone(competing.universe);
const beforeEligible = structuredClone(eligibleUniverse);

const negotiated = negotiateAIContractOffer(
  eligibleUniverse, 111, initial.offer.id, input
);

assert.equal(negotiated.revised, true);
const flexibility = evaluateAIBiddingFlexibility(
  {
    ...eligibleUniverse,
    contractOffers: eligibleUniverse.contractOffers?.filter(
      offer => offer.id !== initial.offer.id
    ),
  },
  147
);

const strategy = generateAIBiddingStrategy({
  teamId: 147,
  playerId: 100,
  fitScore: input.fitScore,
  financialFlexibilityScore:
    flexibility.financialFlexibilityScore,
});

const expectedSalary = Number(
  (21 * strategy.biddingMultiplier).toFixed(3)
);

assert.equal(
  negotiated.offer.annualSalaryMillions,
  expectedSalary
);

assert.equal(
  negotiated.proposal?.biddingMultiplier,
  strategy.biddingMultiplier
);

assert.ok(
  negotiated.offer.annualSalaryMillions > 21
);

assert.ok(
  negotiated.offer.annualSalaryMillions <=
    negotiated.proposal!.maximumAnnualSalaryMillions
);

console.log("Individualized counteroffer value validated: PASS");
assert.equal(negotiated.offer.years, 3);
assert.equal(negotiated.offer.id, initial.offer.id);
assert.equal(negotiated.approval?.decision, "approved");

console.log("Competitive counteroffer approved: PASS");

assert.equal(
  negotiated.offer.lastRevisedDate,
  eligibleUniverse.currentDate
);

assert.equal(
  negotiated.offer.createdDate,
  initial.offer.createdDate
);

console.log("Contract revision date correctly recorded: PASS");

const repeated = negotiateAIContractOffer(
  negotiated.universe, 111, initial.offer.id, input
);

assert.equal(repeated.revised, false);
assert.match(repeated.reason, /cooldown/i);

console.log("Successful counteroffer restarts cooldown: PASS");

assert.equal(negotiated.universe.contractOffers?.length, 2);

console.log("No duplicate offers created: PASS");

assert.deepEqual(
  negotiated.universe.contractOffers?.find(
    offer => offer.id === competing.offer.id
  ),
  competing.offer
);

console.log("Human-controlled competing offer unchanged: PASS");

const leading = negotiateAIContractOffer(
  advanceDays(negotiated.universe, cooldownDays), 111, initial.offer.id, input
);

assert.equal(leading.revised, false);

console.log("Leading offer does not unnecessarily increase: PASS");

const denied = negotiateAIContractOffer(
  eligibleUniverse, 111, initial.offer.id,
  {
    ...input,
    projectedWar: 0.5,
    needScore: 10,
  }
);

assert.equal(denied.revised, false);
assert.equal(denied.approval?.decision, "denied");
assert.deepEqual(denied.offer, initial.offer);

console.log("Ownership denial preserves original offer: PASS");

assert.throws(() =>
  negotiateAIContractOffer(
    competing.universe, 111, competing.offer.id, input
  )
);

console.log("Human-controlled negotiations protected: PASS");

assert.deepEqual(competing.universe, beforeNegotiation);
assert.deepEqual(eligibleUniverse, beforeEligible);

console.log("Original universe unchanged: PASS");

console.log("\nAI NEGOTIATION PIPELINE: PASS");

const preferredContext = new Map([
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

const preferredResult = negotiateAIContractOffer(
  eligibleUniverse,
  111,
  initial.offer.id,
  {
    ...input,
    playerPreference: {
      marketYears: 3,
      contextByTeam: preferredContext,
    },
  }
);

assert.equal(preferredResult.revised, false);
assert.equal(preferredResult.proposal, null);
assert.match(preferredResult.reason, /already preferred/i);
assert.deepEqual(preferredResult.offer, initial.offer);

console.log("Already-preferred AI offer protected: PASS");

const equalContext = new Map([
  [147, {
    playingTimeScore: 70,
    competitivenessScore: 70,
    familiarityScore: 50,
  }],
  [111, {
    playingTimeScore: 70,
    competitivenessScore: 70,
    familiarityScore: 50,
  }],
]);

const preferenceInput = {
  ...input,
  playerPreference: {
    marketYears: 3,
    contextByTeam: equalContext,
  },
};

const preferenceResult = negotiateAIContractOffer(
  eligibleUniverse,
  111,
  initial.offer.id,
  preferenceInput
);

assert.equal(preferenceResult.revised, true);
assert.ok(preferenceResult.offer.annualSalaryMillions > 21);
assert.equal(preferenceResult.offer.years, initial.offer.years);
assert.match(
  preferenceResult.proposal!.reason,
  /preference-based/i
);

console.log("Preference-based counteroffer successfully executed: PASS");

assert.ok(
  preferenceResult.offer.annualSalaryMillions <=
    preferenceResult.proposal!.maximumAnnualSalaryMillions
);

assert.equal(
  preferenceResult.approval?.decision,
  "approved"
);

console.log("Preference-based bidding respects ownership and financial limits: PASS");

const preferenceRepeated = negotiateAIContractOffer(
  preferenceResult.universe,
  111,
  initial.offer.id,
  preferenceInput
);

assert.equal(preferenceRepeated.revised, false);
assert.match(preferenceRepeated.reason, /cooldown/i);

console.log("Preference-based counteroffers respect cooldowns: PASS");

const unreachableContext = new Map([
  [147, {
    playingTimeScore: 0,
    competitivenessScore: 0,
    familiarityScore: 0,
  }],
  [111, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
]);

const unreachableResult = negotiateAIContractOffer(
  eligibleUniverse,
  111,
  initial.offer.id,
  {
    ...input,
    playerPreference: {
      marketYears: 3,
      contextByTeam: unreachableContext,
    },
  }
);

assert.equal(unreachableResult.revised, false);
assert.deepEqual(unreachableResult.offer, initial.offer);

console.log("Unreachable player preferences prevent unnecessary spending: PASS");

assert.deepEqual(eligibleUniverse, beforeEligible);

console.log("Preference-based negotiations preserve original universe: PASS");

console.log("\nPREFERENCE NEGOTIATION INTEGRATION: PASS");

const demandUniverse = {
  ...initial.universe,
  currentDate: "2027-01-10",
};

const demandBefore = structuredClone(demandUniverse);

const demandContext = new Map([
  [147, {
    playingTimeScore: 75,
    competitivenessScore: 75,
    familiarityScore: 50,
  }],
  [111, {
    playingTimeScore: 75,
    competitivenessScore: 75,
    familiarityScore: 50,
  }],
]);

const demandInput = {
  ...input,
  playerPreference: {
    marketYears: 3,
    contextByTeam: demandContext,
  },
};

const playerDriven = negotiateAIContractOffer(
  demandUniverse,
  111,
  initial.offer.id,
  demandInput
);

assert.equal(
  playerDriven.revised,
  true,
  playerDriven.reason
);

assert.match(
  playerDriven.reason,
  /player-requested/i
);

console.log("Combined engine executes player-driven counteroffers: PASS");

assert.equal(
  demandUniverse.contractOffers?.length,
  1
);

console.log("Combined engine negotiates without competing offers: PASS");

assert.equal(
  playerDriven.approval?.decision,
  "approved"
);

console.log("Player-driven negotiations require ownership approval: PASS");

assert.ok(
  playerDriven.offer.totalValueMillions >
    initial.offer.totalValueMillions
);

console.log("Player-driven negotiations improve contract terms: PASS");

assert.equal(
  playerDriven.offer.lastRevisedDate,
  demandUniverse.currentDate
);

console.log("Combined engine records player-driven revision dates: PASS");

const demandRepeated = negotiateAIContractOffer(
  playerDriven.universe,
  111,
  initial.offer.id,
  demandInput
);

assert.equal(demandRepeated.revised, false);
assert.match(demandRepeated.reason, /cooldown/i);

console.log("Combined engine enforces player-driven cooldowns: PASS");

const withoutContext = negotiateAIContractOffer(
  demandUniverse,
  111,
  initial.offer.id,
  input
);

assert.equal(withoutContext.revised, false);
assert.match(withoutContext.reason, /no competing/i);

console.log("Salary-based fallback behavior preserved: PASS");

assert.deepEqual(demandUniverse, demandBefore);

console.log("Combined negotiation engine preserves original universe: PASS");

console.log("\nPLAYER-DRIVEN NEGOTIATION INTEGRATION: PASS");
