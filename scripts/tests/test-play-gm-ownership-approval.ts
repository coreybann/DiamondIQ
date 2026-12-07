import assert from "node:assert/strict";
import { evaluateOwnershipApproval } from "../../src/lib/play-gm/evaluateOwnershipApproval";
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

const strongPlayer = {
  annualSalaryMillions: 30,
  years: 3,
  projectedWar: 6,
  needScore: 95,
  annualSurplusMillions: 18,
};

const weakPlayer = {
  annualSalaryMillions: 30,
  years: 3,
  projectedWar: 0.5,
  needScore: 20,
  annualSurplusMillions: -26,
};

const normal = evaluateOwnershipApproval(team, {
  ...weakPlayer,
  annualSalaryMillions: 10,
});

assert.equal(normal.tier, "within-target");
assert.equal(normal.decision, "approved");
console.log("Normal budget approval: PASS");

const flexible = evaluateOwnershipApproval(team, strongPlayer);

assert.equal(flexible.tier, "flexible");
assert.equal(flexible.decision, "approved");
console.log("Justified flexible spending approved: PASS");

const poorValue = evaluateOwnershipApproval(team, weakPlayer);

assert.equal(poorValue.decision, "denied");
console.log("Poor-value flexible spending denied: PASS");

const exceptional = evaluateOwnershipApproval(team, {
  ...strongPlayer,
  annualSalaryMillions: 50,
  projectedWar: 8,
  annualSurplusMillions: 14,
});

assert.equal(exceptional.tier, "exceptional");
assert.equal(exceptional.decision, "approved");
console.log("Justified exceptional spending approved: PASS");

const special = evaluateOwnershipApproval(team, {
  ...strongPlayer,
  annualSalaryMillions: 80,
  years: 1,
  projectedWar: 12,
  needScore: 100,
  annualSurplusMillions: 16,
});

assert.equal(special.tier, "special-approval");
assert.equal(special.decision, "approved");
console.log("Special approval above ownership thresholds: PASS");

const longTerm = evaluateOwnershipApproval(team, {
  ...strongPlayer,
  years: 10,
});

assert.ok(
  longTerm.justificationScore < flexible.justificationScore
);
assert.ok(
  longTerm.commitmentPenalty > flexible.commitmentPenalty
);
console.log("Long-term commitment penalty: PASS");

const incomplete = evaluateOwnershipApproval(
  { ...team, payrollKnown: false },
  strongPlayer
);

assert.equal(
  incomplete.decision,
  "pending-financial-review"
);
console.log("Incomplete payroll protection: PASS");

const lowNeed = evaluateOwnershipApproval(team, {
  ...strongPlayer,
  needScore: 0,
});

assert.ok(
  lowNeed.justificationScore < flexible.justificationScore
);
console.log("Positional need weighting: PASS");

for (const invalid of [
  { annualSalaryMillions: -1 },
  { years: 0 },
  { years: 2.5 },
  { projectedWar: NaN },
  { needScore: 101 },
  { annualSurplusMillions: Infinity },
]) {
  assert.throws(() =>
    evaluateOwnershipApproval(team, {
      ...strongPlayer,
      ...invalid,
    })
  );
}

console.log("Invalid contract inputs rejected: PASS");

assert.equal(team.payrollMillions, 290);
console.log("Original team unchanged: PASS");

console.log("\nOWNERSHIP APPROVAL TESTS: PASS");
