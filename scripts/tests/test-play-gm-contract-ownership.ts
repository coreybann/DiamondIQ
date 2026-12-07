import assert from "node:assert/strict";
import { evaluateContractOwnership } from "../../src/lib/play-gm/evaluateContractOwnership";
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

const player = {
  projectedWar: 4,
  needScore: 85,
  years: 3,
};

for (const [salary, surplus] of [
  [20, 12],
  [25, 7],
  [32, 0],
  [40, -8],
]) {
  const result = evaluateContractOwnership(team, {
    ...player,
    annualSalaryMillions: salary,
  });

  assert.equal(result.estimatedAnnualValueMillions, 32);
  assert.equal(result.annualSurplusMillions, surplus);
  assert.equal(result.totalCommitmentMillions, salary * 3);

  console.log(`$${salary}M offer valuation: PASS`);
}

const reasonable = evaluateContractOwnership(team, {
  ...player,
  annualSalaryMillions: 20,
});

const expensive = evaluateContractOwnership(team, {
  ...player,
  annualSalaryMillions: 50,
});

assert.equal(reasonable.decision, "approved");
assert.equal(expensive.decision, "denied");
assert.ok(
  reasonable.justificationScore > expensive.justificationScore
);
console.log("Contract price affects ownership decision: PASS");

const longTerm = evaluateContractOwnership(team, {
  ...player,
  annualSalaryMillions: 20,
  years: 8,
});

assert.ok(
  longTerm.justificationScore < reasonable.justificationScore
);
console.log("Contract duration affects ownership decision: PASS");

const negativeWar = evaluateContractOwnership(team, {
  ...player,
  projectedWar: -1,
  annualSalaryMillions: 20,
});

assert.equal(negativeWar.estimatedAnnualValueMillions, 0);
assert.equal(negativeWar.annualSurplusMillions, -20);
console.log("Negative WAR handling: PASS");

const incomplete = evaluateContractOwnership(
  { ...team, payrollKnown: false },
  { ...player, annualSalaryMillions: 20 }
);

assert.equal(
  incomplete.decision,
  "pending-financial-review"
);
console.log("Incomplete financial protection: PASS");

assert.equal(team.payrollMillions, 290);
console.log("Original team unchanged: PASS");

console.log("\nCONTRACT OWNERSHIP TESTS: PASS");
