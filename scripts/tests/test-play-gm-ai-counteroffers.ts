import assert from "node:assert/strict";
import { generateAICounterOffer } from "../../src/lib/play-gm/generateAICounterOffer";

const input = {
  currentAnnualSalaryMillions: 20,
  competingAnnualSalaryMillions: 21,
  marketAnnualSalaryMillions: 20,
  fitScore: 90,
  financialFlexibilityScore: 80,
};

const competitive = generateAICounterOffer(input);

assert.equal(competitive.shouldCounter, true);
assert.equal(competitive.annualSalaryMillions, 21.42);
assert.equal(competitive.maximumAnnualSalaryMillions, 24.3);

console.log("Competitive counteroffer generated: PASS");

const leading = generateAICounterOffer({
  ...input,
  competingAnnualSalaryMillions: 19,
});

assert.equal(leading.shouldCounter, false);
assert.equal(leading.annualSalaryMillions, 20);

console.log("Unnecessary bidding prevented: PASS");

const tied = generateAICounterOffer({
  ...input,
  competingAnnualSalaryMillions: 20,
});

assert.equal(tied.shouldCounter, true);
assert.equal(tied.annualSalaryMillions, 20.4);

console.log("Tied offer improved: PASS");

const expensive = generateAICounterOffer({
  ...input,
  competingAnnualSalaryMillions: 25,
});

assert.equal(expensive.shouldCounter, false);
assert.equal(expensive.annualSalaryMillions, 20);

console.log("Maximum bidding preference enforced: PASS");

const constrained = generateAICounterOffer({
  ...input,
  financialFlexibilityScore: 0,
  competingAnnualSalaryMillions: 23,
});

assert.equal(constrained.shouldCounter, false);

console.log("Financially constrained bidding: PASS");

const wealthy = generateAICounterOffer({
  ...input,
  financialFlexibilityScore: 100,
  competingAnnualSalaryMillions: 23,
});

assert.equal(wealthy.shouldCounter, true);
assert.equal(wealthy.annualSalaryMillions, 23.46);

console.log("Greater financial flexibility supports bidding: PASS");

const limitedInterest = generateAICounterOffer({
  ...input,
  fitScore: 10,
  competingAnnualSalaryMillions: 23,
});

assert.equal(limitedInterest.shouldCounter, false);

console.log("Limited player interest restricts bidding: PASS");

assert.throws(() =>
  generateAICounterOffer({
    ...input,
    financialFlexibilityScore: 101,
  })
);

assert.throws(() =>
  generateAICounterOffer({
    ...input,
    fitScore: -1,
  })
);

assert.throws(() =>
  generateAICounterOffer({
    ...input,
    marketAnnualSalaryMillions: 0,
  })
);

console.log("Invalid negotiation inputs rejected: PASS");

console.log("\nAI COUNTEROFFER GENERATOR: PASS");
