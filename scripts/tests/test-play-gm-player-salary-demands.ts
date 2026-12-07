import assert from "node:assert/strict";
import { generatePlayerSalaryDemand } from "../../src/lib/play-gm/generatePlayerSalaryDemand";
import { evaluatePlayerContractPreference } from "../../src/lib/play-gm/evaluatePlayerContractPreference";

const currentPreference = {
  playerId: 100,
  age: 29,
  years: 3,
  annualSalaryMillions: 20,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  playingTimeScore: 75,
  competitivenessScore: 75,
  familiarityScore: 50,
};

const currentScore =
  evaluatePlayerContractPreference(
    currentPreference
  ).overallScore;

const input = {
  currentPreference,
  requiredPreferenceScore: currentScore + 5,
  maximumAnnualSalaryMillions: 30,
};

const before = structuredClone(input);

const demand = generatePlayerSalaryDemand(input);

assert.equal(demand.shouldRequestIncrease, true);
assert.ok(demand.requestedAnnualSalaryMillions > 20);

console.log("Player requests increased annual salary: PASS");

assert.ok(
  demand.projectedPreferenceScore >=
    input.requiredPreferenceScore
);

console.log("Requested salary satisfies player expectations: PASS");

assert.equal(demand.years, 3);

console.log("Existing contract length preserved: PASS");

assert.ok(
  demand.requestedAnnualSalaryMillions <=
    input.maximumAnnualSalaryMillions
);

console.log("Maximum salary restriction respected: PASS");

const previousSalary = Number(
  (demand.requestedAnnualSalaryMillions - 0.001)
    .toFixed(3)
);

const previousScore =
  evaluatePlayerContractPreference({
    ...currentPreference,
    annualSalaryMillions: previousSalary,
  }).overallScore;

assert.ok(
  previousScore < input.requiredPreferenceScore
);

console.log("Minimum necessary salary calculated: PASS");

assert.equal(
  demand.annualSalaryIncreaseMillions,
  Number(
    (demand.requestedAnnualSalaryMillions - 20)
      .toFixed(3)
  )
);

console.log("Salary increase correctly calculated: PASS");

const satisfied = generatePlayerSalaryDemand({
  ...input,
  requiredPreferenceScore: currentScore,
});

assert.equal(satisfied.shouldRequestIncrease, false);
assert.equal(satisfied.requestedAnnualSalaryMillions, 20);

console.log("Satisfied players avoid unnecessary demands: PASS");

const restricted = generatePlayerSalaryDemand({
  ...input,
  maximumAnnualSalaryMillions: 20,
});

assert.equal(restricted.shouldRequestIncrease, false);

console.log("Unavailable salary increases prevented: PASS");

const unreachable = generatePlayerSalaryDemand({
  ...input,
  requiredPreferenceScore: 100,
  maximumAnnualSalaryMillions: 100,
});

assert.equal(unreachable.shouldRequestIncrease, false);

console.log("Unreachable player expectations handled: PASS");

for (const requiredPreferenceScore of [
  -1, 101, Infinity, NaN
]) {
  assert.throws(() =>
    generatePlayerSalaryDemand({
      ...input,
      requiredPreferenceScore,
    })
  );
}

console.log("Invalid preference thresholds rejected: PASS");

for (const maximumAnnualSalaryMillions of [
  0, -1, 101, Infinity, NaN
]) {
  assert.throws(() =>
    generatePlayerSalaryDemand({
      ...input,
      maximumAnnualSalaryMillions,
    })
  );
}

console.log("Invalid salary restrictions rejected: PASS");

assert.deepEqual(input, before);

console.log("Original negotiation inputs unchanged: PASS");

console.log("\nPLAYER SALARY DEMAND TESTS: PASS");
