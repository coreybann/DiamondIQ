import assert from "node:assert/strict";
import { generatePlayerContractDemandOptions } from "../../src/lib/play-gm/generatePlayerContractDemandOptions";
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
  maximumContractYears: 6,
};

const before = structuredClone(input);

const result =
  generatePlayerContractDemandOptions(input);

assert.equal(result.optionCount, 4);

console.log("Multiple contract alternatives generated: PASS");

assert.ok(
  result.options.every(
    option =>
      option.projectedPreferenceScore >=
      input.requiredPreferenceScore
  )
);

console.log("All contract alternatives satisfy player expectations: PASS");

assert.ok(
  result.options.every(
    option =>
      option.years >= 3 &&
      option.years <= 6
  )
);

console.log("Contract length restrictions respected: PASS");

assert.ok(
  result.options.every(
    option =>
      option.annualSalaryMillions >= 20 &&
      option.annualSalaryMillions <= 30
  )
);

console.log("Annual salary restrictions respected: PASS");

for (const option of result.options) {
  assert.equal(
    option.totalValueMillions,
    Number(
      (option.years * option.annualSalaryMillions)
        .toFixed(3)
    )
  );
}

console.log("Guaranteed contract values calculated correctly: PASS");

for (const option of result.options) {
  if (option.annualSalaryMillions > 20) {
    const previousScore =
      evaluatePlayerContractPreference({
        ...currentPreference,
        years: option.years,
        annualSalaryMillions: Number(
          (option.annualSalaryMillions - 0.001)
            .toFixed(3)
        ),
      }).overallScore;

    assert.ok(
      previousScore < input.requiredPreferenceScore
    );
  }
}

console.log("Minimum necessary salary calculated for each contract length: PASS");

assert.equal(
  result.lowestCostOption?.totalValueMillions,
  Math.min(
    ...result.options.map(
      option => option.totalValueMillions
    )
  )
);

console.log("Lowest-cost contract correctly identified: PASS");

const extensionScore =
  evaluatePlayerContractPreference({
    ...currentPreference,
    years: 4,
  }).overallScore;

assert.ok(extensionScore > currentScore);

const extensionOnly =
  generatePlayerContractDemandOptions({
    ...input,
    requiredPreferenceScore:
      (currentScore + extensionScore) / 2,
    maximumAnnualSalaryMillions: 20,
    maximumContractYears: 4,
  });

assert.equal(extensionOnly.optionCount, 1);
assert.equal(extensionOnly.lowestCostOption?.years, 4);
assert.equal(
  extensionOnly.lowestCostOption?.annualSalaryMillions,
  20
);

console.log("Additional guaranteed years can replace salary increases: PASS");

const satisfied =
  generatePlayerContractDemandOptions({
    ...input,
    requiredPreferenceScore: currentScore,
  });

assert.equal(satisfied.currentOfferSatisfiesDemand, true);
assert.equal(satisfied.optionCount, 0);

console.log("Satisfied players avoid unnecessary contract demands: PASS");

const unreachable =
  generatePlayerContractDemandOptions({
    ...input,
    requiredPreferenceScore: 100,
  });

assert.equal(unreachable.optionCount, 0);
assert.equal(unreachable.lowestCostOption, null);

console.log("Unreachable contract demands handled: PASS");

for (const maximumContractYears of [
  0, 2, 3.5, 16, Infinity, NaN
]) {
  assert.throws(() =>
    generatePlayerContractDemandOptions({
      ...input,
      maximumContractYears,
    })
  );
}

console.log("Invalid contract length limits rejected: PASS");

assert.deepEqual(input, before);

console.log("Original contract inputs unchanged: PASS");

console.log("\nPLAYER CONTRACT DEMAND OPTION TESTS: PASS");
