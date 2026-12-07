import assert from "node:assert/strict";
import { submitAIContractOffer } from "../../src/lib/play-gm/submitAIContractOffer";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  schemaVersion: 1,
  initializedAt: "2026-11-30T00:00:00Z",
  currentDate: "2026-11-30",
  startingDate: "2026-11-30",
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

const input = {
  annualSalaryMillions: 10,
  years: 3,
  projectedWar: 3,
  needScore: 85,
};

const approved = submitAIContractOffer(
  universe, 111, 147, 100, input
);

assert.equal(approved.submitted, true);
assert.ok(approved.offer);
assert.equal(approved.offer.teamId, 147);
assert.equal(approved.offer.playerId, 100);
assert.equal(approved.offer.annualSalaryMillions, 10);
assert.equal(approved.universe.contractOffers?.length, 1);
console.log("Approved AI offer submitted: PASS");

const denied = submitAIContractOffer(
  universe, 111, 147, 100, {
    ...input,
    annualSalaryMillions: 60,
    projectedWar: 0.5,
    needScore: 10,
  }
);

assert.equal(denied.submitted, false);
assert.equal(denied.offer, null);
assert.equal(denied.approval?.decision, "denied");
assert.equal(denied.universe.contractOffers?.length, 0);
console.log("Denied AI offer blocked: PASS");

const incomplete = structuredClone(universe);
incomplete.teams[0].payrollKnown = false;

const pending = submitAIContractOffer(
  incomplete, 111, 147, 100, input
);

assert.equal(pending.submitted, true);
assert.equal(pending.approval?.decision, "approved");
assert.equal(pending.approval?.payrollEstimated, true);
assert.equal(
  pending.approval?.financialInformationComplete,
  false
);
console.log("Estimated payroll offer submission: PASS");

assert.throws(() =>
  submitAIContractOffer(universe, 147, 147, 100, input)
);
console.log("Human-controlled team protected: PASS");

const unavailable = structuredClone(universe);
unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const blocked = submitAIContractOffer(
  unavailable, 111, 147, 100, input
);

assert.equal(blocked.submitted, false);
assert.equal(blocked.offer, null);
console.log("Unavailable free agent protected: PASS");

assert.equal(universe.contractOffers?.length, 0);
assert.equal(universe.teams[0].payrollMillions, 290);
assert.equal(universe.players[0].organizationId, null);
console.log("Original universe unchanged: PASS");

console.log("\nAI CONTRACT SUBMISSION TESTS: PASS");
