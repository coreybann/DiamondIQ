import assert from "node:assert/strict";
import { evaluateOwnershipSpending } from "../../src/lib/play-gm/evaluateOwnershipSpending";
import type { GMTeam } from "../../src/lib/play-gm/universeTypes";

const team: GMTeam = {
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
};

const cases = [
  [0, "within-target"],
  [10, "within-target"],
  [13.15, "within-target"],
  [13.16, "flexible"],
  [30, "flexible"],
  [43.46, "flexible"],
  [43.47, "exceptional"],
  [60, "exceptional"],
  [73.78, "exceptional"],
  [73.79, "special-approval"],
  [100, "special-approval"],
] as const;

for (const [amount, expected] of cases) {
  const result = evaluateOwnershipSpending(team, amount);

  assert.equal(result.tier, expected);
  assert.equal(
    result.automaticallyApproved,
    expected === "within-target"
  );
  assert.equal(
    result.requiresOwnershipReview,
    expected !== "within-target"
  );

  console.log(`Additional $${amount}M: ${expected} — PASS`);
}

const incomplete = evaluateOwnershipSpending(
  { ...team, payrollKnown: false },
  10
);

assert.equal(incomplete.tier, "unknown");
assert.equal(incomplete.automaticallyApproved, false);
assert.equal(incomplete.financialInformationComplete, false);
console.log("Incomplete payroll protection: PASS");

const missingBudget = evaluateOwnershipSpending(
  { ...team, ownershipBudget: undefined },
  10
);

assert.equal(missingBudget.tier, "unknown");
assert.equal(missingBudget.automaticallyApproved, false);
console.log("Missing ownership budget protection: PASS");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(() => evaluateOwnershipSpending(team, amount));
}

console.log("Invalid spending amounts rejected: PASS");
assert.equal(team.payrollMillions, 290);
console.log("Original team unchanged: PASS");

console.log("\nOWNERSHIP SPENDING TESTS: PASS");
