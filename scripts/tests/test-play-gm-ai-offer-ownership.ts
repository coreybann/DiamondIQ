import assert from "node:assert/strict";
import { evaluateAIOfferOwnership } from "../../src/lib/play-gm/evaluateAIOfferOwnership";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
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
  players: [],
  contractOffers: [],
} as unknown as GMUniverse;

const input = {
  annualSalaryMillions: 10,
  years: 3,
  projectedWar: 2,
  needScore: 50,
};

const initial = evaluateAIOfferOwnership(
  universe, 147, 100, input
);

assert.equal(initial.reservedPayrollMillions, 0);
assert.equal(initial.projectedPayrollMillions, 300);
assert.equal(initial.tier, "within-target");
assert.equal(initial.canSubmitOffer, true);
console.log("Initial offer approved: PASS");

universe.contractOffers = [{
  id: "pending-1",
  teamId: 147,
  playerId: 200,
  annualSalaryMillions: 30,
  years: 3,
  status: "pending",
}] as GMUniverse["contractOffers"];

const reserved = evaluateAIOfferOwnership(
  universe, 147, 100, input
);

assert.equal(reserved.reservedPayrollMillions, 30);
assert.equal(reserved.projectedPayrollMillions, 330);
assert.equal(reserved.tier, "flexible");
assert.equal(reserved.pendingOfferCount, 1);
console.log("Pending payroll reservation: PASS");

const revised = evaluateAIOfferOwnership(
  universe, 147, 200, input
);

assert.equal(revised.reservedPayrollMillions, 0);
assert.equal(revised.projectedPayrollMillions, 300);
console.log("Revised offer avoids double counting: PASS");

const rejected = structuredClone(universe);
rejected.contractOffers![0].status = "rejected";

assert.equal(
  evaluateAIOfferOwnership(
    rejected, 147, 100, input
  ).reservedPayrollMillions,
  0
);
console.log("Rejected offer releases reservation: PASS");

const otherTeam = structuredClone(universe);
otherTeam.contractOffers![0].teamId = 111;

assert.equal(
  evaluateAIOfferOwnership(
    otherTeam, 147, 100, input
  ).reservedPayrollMillions,
  0
);
console.log("Other team commitments excluded: PASS");

const incomplete = structuredClone(universe);
incomplete.teams[0].payrollKnown = false;

const review = evaluateAIOfferOwnership(
  incomplete, 147, 100, input
);

assert.equal(review.payrollEstimated, true);
assert.equal(review.financialInformationComplete, false);
assert.equal(review.unknownSalaryReserveMillions, 0);
console.log("Estimated payroll classification: PASS");

assert.throws(() =>
  evaluateAIOfferOwnership(universe, -1, 100, input)
);
console.log("Invalid team rejected: PASS");

assert.equal(universe.teams[0].payrollMillions, 290);
assert.equal(universe.contractOffers![0].status, "pending");
console.log("Original universe unchanged: PASS");

console.log("\nAI OFFER OWNERSHIP TESTS: PASS");
