import assert from "node:assert/strict";
import {
  calculateOwnershipBudget
} from "../../src/lib/play-gm/calculateOwnershipBudget";

function history(values: number[]) {
  return values.map((payrollMillions, index) => ({
    season: 2022 + index,
    payrollMillions,
  }));
}

const yankees = calculateOwnershipBudget(
  history([252.96, 278.75, 315.87, 304.09, 304.60])
);

assert.ok(
  Math.abs(yankees.targetPayrollMillions - 303.15) < 0.02
);
console.log("Yankees ownership budget: PASS");

const whiteSox = calculateOwnershipBudget(
  history([203.20, 162.87, 142.92, 79.96, 98.00])
);

assert.ok(
  Math.abs(whiteSox.exceptionalPayrollMillions - 123.87) < 0.02
);
console.log("White Sox recent spending adjustment: PASS");

const athletics = calculateOwnershipBudget(
  history([48.44, 62.26, 63.50, 78.38, 98.70])
);

assert.ok(
  Math.abs(athletics.targetPayrollMillions - 91.69) < 0.02
);
console.log("Athletics ownership budget: PASS");

for (const budget of [yankees, whiteSox, athletics]) {
  assert.ok(
    budget.flexiblePayrollMillions >= budget.targetPayrollMillions
  );
  assert.ok(
    budget.exceptionalPayrollMillions >= budget.flexiblePayrollMillions
  );
}
console.log("Spending threshold ordering: PASS");

assert.throws(() =>
  calculateOwnershipBudget(history([100, 110]))
);
console.log("Incomplete history rejected: PASS");

assert.throws(() =>
  calculateOwnershipBudget(
    history([100, 110, -120, 130, 140])
  )
);
console.log("Invalid payroll rejected: PASS");

assert.throws(() =>
  calculateOwnershipBudget(
    history([100, 110, NaN, 130, 140])
  )
);
console.log("Non-finite payroll rejected: PASS");

assert.deepEqual(
  calculateOwnershipBudget(
    history([100, 110, 120, 130, 140]).reverse()
  ),
  calculateOwnershipBudget(
    history([100, 110, 120, 130, 140])
  )
);
console.log("Unsorted history handling: PASS");

console.log("\nALL OWNERSHIP BUDGET TESTS PASSED");
