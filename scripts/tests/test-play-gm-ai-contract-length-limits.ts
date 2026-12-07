import assert from "node:assert/strict";
import { generateAIContractLengthLimit } from "../../src/lib/play-gm/generateAIContractLengthLimit";

const ageCases = [
  [24, 15],
  [25, 15],
  [26, 12],
  [27, 12],
  [28, 10],
  [29, 10],
  [30, 8],
  [31, 8],
  [32, 6],
  [33, 6],
  [34, 4],
  [35, 4],
  [36, 3],
  [37, 3],
  [38, 2],
  [39, 2],
  [40, 1],
  [42, 1],
];

for (const [age, expected] of ageCases) {
  const result = generateAIContractLengthLimit(
    age, 15, 1
  );

  assert.equal(
    result.ageBasedMaximumYears,
    expected
  );

  assert.equal(
    result.maximumContractYears,
    expected
  );
}

console.log("All age-based contract limits validated: PASS");

const youngStar =
  generateAIContractLengthLimit(25, 12, 12);

assert.equal(youngStar.maximumContractYears, 14);
assert.equal(youngStar.additionalYearsAllowed, 2);

console.log("Young stars eligible for long-term contracts: PASS");

const veteran =
  generateAIContractLengthLimit(38, 2, 2);

assert.equal(veteran.maximumContractYears, 2);
assert.equal(veteran.canIncreaseContractLength, false);

console.log("Aging veterans protected against excessive commitments: PASS");

const marketLimited =
  generateAIContractLengthLimit(27, 3, 3);

assert.equal(marketLimited.maximumContractYears, 5);

console.log("Market-based contract limits respected: PASS");

const ageLimited =
  generateAIContractLengthLimit(35, 5, 3);

assert.equal(ageLimited.maximumContractYears, 4);

console.log("Age restrictions override longer market limits: PASS");

const existingLongOffer =
  generateAIContractLengthLimit(38, 4, 4);

assert.equal(existingLongOffer.maximumContractYears, 4);
assert.equal(existingLongOffer.additionalYearsAllowed, 0);
assert.equal(existingLongOffer.existingOfferExceedsAgeLimit, true);

console.log("Existing long-term offers preserved without further extensions: PASS");

const unknownAge =
  generateAIContractLengthLimit(null, 10, 3);

assert.equal(unknownAge.effectiveAge, 30);
assert.equal(unknownAge.ageEstimated, true);
assert.equal(unknownAge.maximumContractYears, 8);

console.log("Missing player age handled: PASS");

const maximum =
  generateAIContractLengthLimit(24, 15, 14);

assert.equal(maximum.maximumContractYears, 15);

console.log("Absolute contract length ceiling respected: PASS");

for (const age of [0, -1, Infinity, NaN]) {
  assert.throws(() =>
    generateAIContractLengthLimit(age, 3, 3)
  );
}

console.log("Invalid player ages rejected: PASS");

for (const years of [0, -1, 1.5, 16, Infinity, NaN]) {
  assert.throws(() =>
    generateAIContractLengthLimit(29, years, 3)
  );

  assert.throws(() =>
    generateAIContractLengthLimit(29, 3, years)
  );
}

console.log("Invalid contract lengths rejected: PASS");

console.log("\nAI CONTRACT LENGTH LIMIT TESTS: PASS");
