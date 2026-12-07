import assert from "node:assert/strict";
import type { GMTeam } from "../../src/lib/play-gm/universeTypes";
import { evaluateTeamBudget } from "../../src/lib/play-gm/evaluateTeamBudget";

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
    historicalBaselineMillions: 300.97,
    targetPayrollMillions: 303.15,
    flexiblePayrollMillions: 333.46,
    exceptionalPayrollMillions: 363.78,
  },
};

const budget = evaluateTeamBudget(team);

assert.equal(budget.ownershipBudgetKnown, true);
assert.equal(budget.budgetMillions, 303.15);
console.log("Ownership budget recognized: PASS");

assert.equal(budget.availablePayrollMillions.toFixed(2), "13.15");
assert.equal(budget.flexibleSpendingMillions.toFixed(2), "43.46");
assert.equal(budget.exceptionalSpendingMillions.toFixed(2), "73.78");
console.log("Spending allowances calculated correctly: PASS");

const aboveTarget = evaluateTeamBudget({
  ...team,
  payrollMillions: 320,
});

assert.equal(aboveTarget.availablePayrollMillions, 0);
assert.equal(aboveTarget.flexibleSpendingMillions.toFixed(2), "13.46");
console.log("Flexible spending above target: PASS");

const aboveExceptional = evaluateTeamBudget({
  ...team,
  payrollMillions: 380,
});

assert.equal(aboveExceptional.currentPayrollMillions, 380);
assert.equal(aboveExceptional.exceptionalSpendingMillions, 0);
console.log("Existing payroll commitments preserved: PASS");

const unknownPayroll = evaluateTeamBudget({
  ...team,
  payrollKnown: false,
});

assert.equal(unknownPayroll.currentPayrollMillions, 290);
assert.equal(unknownPayroll.ownershipBudgetKnown, true);
assert.equal(unknownPayroll.availablePayrollMillions, 0);
assert.equal(unknownPayroll.flexibleSpendingMillions, 0);
assert.equal(unknownPayroll.exceptionalSpendingMillions, 0);
console.log("Incomplete payroll spending protection: PASS");

const legacy = evaluateTeamBudget({
  ...team,
  ownershipBudget: undefined,
  payrollBudgetMillions: 350,
});

assert.equal(legacy.ownershipBudgetKnown, false);
assert.equal(legacy.availablePayrollMillions, 0);
console.log("Legacy budget formula disabled: PASS");

const invalid = evaluateTeamBudget({
  ...team,
  ownershipBudget: {
    ...team.ownershipBudget!,
    flexiblePayrollMillions: 200,
  },
});

assert.equal(invalid.ownershipBudgetKnown, false);
assert.equal(invalid.availablePayrollMillions, 0);
console.log("Invalid ownership thresholds rejected: PASS");

console.log("\nALL OWNERSHIP EVALUATOR TESTS PASSED");
