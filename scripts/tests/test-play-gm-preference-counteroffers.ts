import assert from "node:assert/strict";
import { generatePreferenceBasedCounterOffer } from "../../src/lib/play-gm/generatePreferenceBasedCounterOffer";
import { evaluatePlayerContractPreference } from "../../src/lib/play-gm/evaluatePlayerContractPreference";

const preference = {
  playerId: 100,
  age: 28,
  years: 3,
  annualSalaryMillions: 20,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  playingTimeScore: 75,
  competitivenessScore: 70,
  familiarityScore: 50,
};

const current = evaluatePlayerContractPreference(
  preference
);

const competing = evaluatePlayerContractPreference({
  ...preference,
  annualSalaryMillions: 21,
});

const input = {
  currentPreference: preference,
  preferredCompetingScore: competing.overallScore,
  maximumAnnualSalaryMillions: 25,
  biddingMultiplier: 1.02,
};

const before = structuredClone(input);

const result = generatePreferenceBasedCounterOffer(
  input
);

assert.equal(result.shouldCounter, true);
assert.ok(result.annualSalaryMillions > 20);
assert.ok(
  result.proposedPreferenceScore >
  competing.overallScore
);

console.log("Competitive preference-based counteroffer generated: PASS");

assert.ok(
  result.annualSalaryMillions <=
  input.maximumAnnualSalaryMillions
);

console.log("Maximum bidding limit respected: PASS");

const previousSalary = Number(
  (result.annualSalaryMillions - 0.001).toFixed(3)
);

const previousScore = evaluatePlayerContractPreference({
  ...preference,
  annualSalaryMillions: previousSalary,
}).overallScore;

assert.ok(
  previousScore <= competing.overallScore
);

console.log("Minimum competitive salary identified: PASS");

const leading = generatePreferenceBasedCounterOffer({
  ...input,
  preferredCompetingScore:
    current.overallScore - 1,
});

assert.equal(leading.shouldCounter, false);
assert.equal(leading.annualSalaryMillions, 20);

console.log("Already-preferred offers remain unchanged: PASS");

const unaffordable = generatePreferenceBasedCounterOffer({
  ...input,
  maximumAnnualSalaryMillions: 20.1,
});

assert.equal(unaffordable.shouldCounter, false);
assert.equal(unaffordable.annualSalaryMillions, 20);

console.log("Unaffordable bidding increments rejected: PASS");

const unreachable = generatePreferenceBasedCounterOffer({
  ...input,
  preferredCompetingScore: 100,
});

assert.equal(unreachable.shouldCounter, false);
assert.equal(unreachable.annualSalaryMillions, 20);

console.log("Unreachable player preferences handled: PASS");

const minimumIncrease = generatePreferenceBasedCounterOffer({
  ...input,
  preferredCompetingScore: current.overallScore,
});

assert.equal(minimumIncrease.shouldCounter, true);
assert.ok(
  minimumIncrease.annualSalaryMillions >= 20.4
);

console.log("Individualized minimum bidding increment enforced: PASS");

assert.equal(
  result.preferenceImprovement,
  Number(
    (
      result.proposedPreferenceScore -
      result.currentPreferenceScore
    ).toFixed(3)
  )
);

console.log("Preference improvement calculated correctly: PASS");

assert.deepEqual(
  generatePreferenceBasedCounterOffer(input),
  result
);

console.log("Counteroffer calculations deterministic: PASS");

for (const invalid of [
  { preferredCompetingScore: -1 },
  { preferredCompetingScore: 101 },
  { preferredCompetingScore: NaN },
  { maximumAnnualSalaryMillions: 0 },
  { maximumAnnualSalaryMillions: Infinity },
  { biddingMultiplier: 1 },
  { biddingMultiplier: 1.05 },
]) {
  assert.throws(() =>
    generatePreferenceBasedCounterOffer({
      ...input,
      ...invalid,
    })
  );
}

console.log("Invalid counteroffer inputs rejected: PASS");

assert.deepEqual(input, before);

console.log("Original counteroffer inputs unchanged: PASS");

console.log("\nPREFERENCE-BASED COUNTEROFFER TESTS: PASS");
