import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  calculateOwnershipBudget,
  type HistoricalPayroll,
} from "../../src/lib/play-gm/calculateOwnershipBudget";

const data = JSON.parse(
  readFileSync(
    "src/lib/play-gm/local-data/ownership-payroll-history.json",
    "utf8"
  )
) as {
  startingSeason: number;
  teams: Record<string, HistoricalPayroll[]>;
};

assert.equal(data.startingSeason, 2027);
assert.equal(Object.keys(data.teams).length, 30);

const results = Object.entries(data.teams).map(
  ([team, history]) => {
    const budget = calculateOwnershipBudget(history);

    assert.ok(budget.targetPayrollMillions > 0);
    assert.ok(
      budget.flexiblePayrollMillions >=
      budget.targetPayrollMillions
    );
    assert.ok(
      budget.exceptionalPayrollMillions >=
      budget.flexiblePayrollMillions
    );

    return {
      team,
      target: budget.targetPayrollMillions,
      flexible: budget.flexiblePayrollMillions,
      exceptional: budget.exceptionalPayrollMillions,
    };
  }
);

results.sort((a, b) => b.target - a.target);

console.table(results);

console.log("Teams validated:", results.length);
console.log("ALL OWNERSHIP PROFILES PASSED");
