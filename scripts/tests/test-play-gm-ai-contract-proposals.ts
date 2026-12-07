import assert from "node:assert/strict";
import { generateAIContractProposal } from "../../src/lib/play-gm/generateAIContractProposal";

const cases = [
  [100, "strong", 21],
  [70, "strong", 19.8],
  [69, "moderate", 19.76],
  [45, "moderate", 18.8],
  [44, "limited", 18.76],
  [0, "limited", 17],
] as const;

for (const [fitScore, interestLevel, salary] of cases) {
  const result = generateAIContractProposal({
    marketAnnualSalaryMillions: 20,
    marketYears: 3,
    fitScore,
  });

  assert.equal(result.interestLevel, interestLevel);
  assert.equal(result.annualSalaryMillions, salary);
  assert.equal(result.years, 3);
  assert.equal(result.totalValueMillions, Number((salary * 3).toFixed(3)));

  console.log(`Fit score ${fitScore}: ${interestLevel} — PASS`);
}

const minimum = generateAIContractProposal({
  marketAnnualSalaryMillions: 0.8,
  marketYears: 1,
  fitScore: 30,
});

assert.equal(minimum.annualSalaryMillions, 0.78);
console.log("Provisional minimum salary protection: PASS");

const longTerm = generateAIContractProposal({
  marketAnnualSalaryMillions: 30,
  marketYears: 7,
  fitScore: 90,
});

assert.equal(longTerm.years, 7);
assert.equal(longTerm.totalValueMillions, 216.3);
console.log("Long-term contract calculation: PASS");

const input = {
  marketAnnualSalaryMillions: 20,
  marketYears: 3,
  fitScore: 80,
};

for (const invalid of [
  { marketAnnualSalaryMillions: 0 },
  { marketAnnualSalaryMillions: Infinity },
  { marketYears: 0 },
  { marketYears: 2.5 },
  { fitScore: -1 },
  { fitScore: 101 },
  { fitScore: NaN },
]) {
  assert.throws(() =>
    generateAIContractProposal({
      ...input,
      ...invalid,
    })
  );
}

console.log("Invalid proposal inputs rejected: PASS");


const strongA = generateAIContractProposal({
  ...input,
  fitScore: 75,
});

const strongB = generateAIContractProposal({
  ...input,
  fitScore: 95,
});

assert.equal(strongA.interestLevel, "strong");
assert.equal(strongB.interestLevel, "strong");
assert.equal(strongA.annualSalaryMillions, 20);
assert.equal(strongB.annualSalaryMillions, 20.8);
assert.ok(
  strongB.annualSalaryMillions >
  strongA.annualSalaryMillions
);

console.log("Individualized bidding within interest tiers: PASS");

console.log("\nAI CONTRACT PROPOSAL TESTS: PASS");
