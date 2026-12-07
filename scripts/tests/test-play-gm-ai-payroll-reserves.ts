import assert from "node:assert/strict";
import { evaluateAIOfferOwnership } from "../../src/lib/play-gm/evaluateAIOfferOwnership";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [1, 2, 3],
    payrollMillions: 290,
    payrollKnown: false,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 300,
      targetPayrollMillions: 303.15,
      flexiblePayrollMillions: 333.46,
      exceptionalPayrollMillions: 363.78,
    },
  }],
  players: [
    {
      id: 1,
      name: "Accounted Payroll",
      age: 30,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: 290,
      salaryType: "listed",
    },
    {
      id: 2,
      name: "Young Player",
      age: 22,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: null,
      salaryType: "unknown",
    },
    {
      id: 3,
      name: "Veteran Player",
      age: 34,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: null,
      salaryType: "unknown",
    },
  ],
  contractOffers: [],
} as unknown as GMUniverse;

const input = {
  annualSalaryMillions: 10,
  years: 3,
  projectedWar: 0.5,
  needScore: 10,
};

const before = structuredClone(universe);

const result = evaluateAIOfferOwnership(
  universe, 147, 100, input
);

assert.equal(result.unknownSalaryReserveMillions, 10.78);
assert.equal(result.unknownSalaryCount, 2);
assert.equal(result.evaluationPayrollMillions, 300.78);
console.log("Unknown salary reserves included: PASS");

assert.equal(result.projectedPayrollMillions, 310.78);
assert.equal(result.tier, "flexible");
assert.equal(result.decision, "denied");
console.log("Salary reserves influence ownership decisions: PASS");

assert.equal(result.payrollEstimated, true);
assert.equal(result.financialInformationComplete, false);
console.log("Financial uncertainty preserved: PASS");

const strongPlayer = evaluateAIOfferOwnership(
  universe, 147, 100, {
    ...input,
    projectedWar: 5,
    needScore: 95,
  }
);

assert.equal(strongPlayer.decision, "approved");
assert.equal(strongPlayer.canSubmitOffer, true);
console.log("High-value offer approved with estimated payroll: PASS");

const pending = structuredClone(universe);

pending.contractOffers = [{
  id: "pending-1",
  teamId: 147,
  playerId: 200,
  annualSalaryMillions: 30,
  years: 3,
  status: "pending",
}] as GMUniverse["contractOffers"];

const combined = evaluateAIOfferOwnership(
  pending, 147, 100, input
);

assert.equal(combined.reservedPayrollMillions, 30);
assert.equal(combined.unknownSalaryReserveMillions, 10.78);
assert.equal(combined.projectedPayrollMillions, 340.78);
assert.equal(combined.tier, "exceptional");
console.log("Combined payroll reservations: PASS");


const accounted = structuredClone(universe);

accounted.players[0].salaryMillions = 280;

const protectedPayroll = evaluateAIOfferOwnership(
  accounted, 147, 100, input
);

assert.equal(
  protectedPayroll.existingPayrollMillions,
  290
);

assert.equal(
  protectedPayroll.evaluationPayrollMillions,
  300.78
);

assert.equal(
  protectedPayroll.projectedPayrollMillions,
  310.78
);

assert.equal(protectedPayroll.tier, "flexible");
assert.equal(protectedPayroll.decision, "denied");

console.log("Existing accounted payroll protected: PASS");

const higherRosterPayroll = structuredClone(universe);

higherRosterPayroll.players[0].salaryMillions = 300;

const higherEstimate = evaluateAIOfferOwnership(
  higherRosterPayroll, 147, 100, input
);

assert.equal(
  higherEstimate.evaluationPayrollMillions,
  310.78
);

assert.equal(
  higherEstimate.projectedPayrollMillions,
  320.78
);

console.log("Higher known roster payroll preserved: PASS");

assert.deepEqual(universe, before);
console.log("Original universe unchanged: PASS");

console.log("\nAI PAYROLL RESERVE INTEGRATION: PASS");
