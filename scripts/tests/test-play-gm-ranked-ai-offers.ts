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
  }, {
    id: 111,
    name: "Boston Red Sox",
    abbreviation: "BOS",
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: true,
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

const strong = submitRankedAIContractOffer(
  universe, 111, 147, target
);

assert.equal(strong.proposal.interestLevel, "strong");
assert.equal(strong.proposal.annualSalaryMillions, 19.948);
assert.equal(strong.submitted, true);
assert.equal(strong.offer?.annualSalaryMillions, 19.948);
assert.equal(strong.offer?.years, 3);
console.log("Strong-interest offer submitted: PASS");

const moderate = submitRankedAIContractOffer(
  universe, 111, 147, {
    ...target,
    fitScore: 60,
  }
);

assert.equal(moderate.proposal.annualSalaryMillions, 18.748);
assert.equal(moderate.submitted, true);
assert.equal(moderate.offer?.annualSalaryMillions, 18.748);
console.log("Moderate-interest offer submitted: PASS");

const denied = submitRankedAIContractOffer(
  universe, 111, 147, {
    ...target,
    marketAnnualSalaryMillions: 60,
    projectedWar: 0.5,
    needScore: 10,
    fitScore: 20,
  }
);

assert.equal(denied.submitted, false);
assert.equal(denied.approval?.decision, "denied");
assert.equal(denied.offer, null);
console.log("Ownership denial enforced: PASS");

assert.throws(() =>
  submitRankedAIContractOffer(
    universe, 147, 147, target
  )
);
console.log("Human-controlled team protected: PASS");

const unavailable = structuredClone(universe);
unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const blocked = submitRankedAIContractOffer(
  unavailable, 111, 147, target
);

assert.equal(blocked.submitted, false);
assert.equal(blocked.offer, null);
console.log("Unavailable player protected: PASS");


const wealthy = structuredClone(universe);
wealthy.teams[0].payrollMillions = 200;

const aggressive = submitRankedAIContractOffer(
  wealthy, 111, 147, target
);

assert.equal(
  aggressive.financialFlexibility.financialFlexibilityScore,
  100
);
assert.equal(aggressive.proposal.annualSalaryMillions, 21.6);
assert.equal(aggressive.submitted, true);
assert.ok(
  aggressive.proposal.annualSalaryMillions >
  strong.proposal.annualSalaryMillions
);
console.log("Financial flexibility increases bidding: PASS");

const constrained = structuredClone(universe);
constrained.teams[0].payrollMillions = 310;

const conservative = submitRankedAIContractOffer(
  constrained, 111, 147, target
);

assert.equal(
  conservative.financialFlexibility.financialFlexibilityScore,
  0
);
assert.equal(conservative.proposal.annualSalaryMillions, 19.6);
assert.ok(
  conservative.proposal.annualSalaryMillions <
  strong.proposal.annualSalaryMillions
);
console.log("Limited flexibility reduces bidding: PASS");

assert.deepEqual(universe, before);
console.log("Original universe unchanged: PASS");

console.log("\nRANKED AI OFFER PIPELINE: PASS");
