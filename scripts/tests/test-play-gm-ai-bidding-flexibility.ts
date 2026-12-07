import assert from "node:assert/strict";
import { evaluateAIBiddingFlexibility } from "../../src/lib/play-gm/evaluateAIBiddingFlexibility";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 150,
    payrollKnown: true,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 200,
      targetPayrollMillions: 200,
      flexiblePayrollMillions: 220,
      exceptionalPayrollMillions: 240,
    },
  }],
  players: [],
  contractOffers: [],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const cases = [
  [100, 100],
  [150, 100],
  [160, 80],
  [170, 60],
  [180, 40],
  [190, 20],
  [200, 0],
  [220, 0],
];

for (const [payroll, expected] of cases) {
  const copy = structuredClone(universe);
  copy.teams[0].payrollMillions = payroll;

  const result = evaluateAIBiddingFlexibility(copy, 147);

  assert.equal(result.financialFlexibilityScore, expected);

  console.log(
    `Payroll $${payroll}M — flexibility ${expected}: PASS`
  );
}

const pending = structuredClone(universe);

pending.contractOffers = [{
  id: "pending-1",
  teamId: 147,
  playerId: 100,
  annualSalaryMillions: 20,
  years: 3,
  status: "pending",
}] as GMUniverse["contractOffers"];

const reserved = evaluateAIBiddingFlexibility(pending, 147);

assert.equal(reserved.reservedPayrollMillions, 20);
assert.equal(reserved.committedPayrollMillions, 170);
assert.equal(reserved.financialFlexibilityScore, 60);
console.log("Pending offers reduce flexibility: PASS");

const unknown = structuredClone(universe);
unknown.teams[0].payrollKnown = false;

const estimated = evaluateAIBiddingFlexibility(unknown, 147);

assert.equal(estimated.basePayrollMillions, 150);
assert.equal(estimated.committedPayrollMillions, 150);
assert.equal(estimated.payrollEstimated, true);
console.log("Existing payroll preserved when incomplete: PASS");

const missing = structuredClone(universe);
delete missing.teams[0].ownershipBudget;

const unavailable = evaluateAIBiddingFlexibility(missing, 147);

assert.equal(unavailable.ownershipBudgetKnown, false);
assert.equal(unavailable.financialFlexibilityScore, 0);
console.log("Missing ownership information handled: PASS");

assert.throws(() =>
  evaluateAIBiddingFlexibility(universe, 999)
);
console.log("Invalid team rejected: PASS");

assert.deepEqual(universe, before);
console.log("Original universe unchanged: PASS");

console.log("\nAI BIDDING FLEXIBILITY TESTS: PASS");
