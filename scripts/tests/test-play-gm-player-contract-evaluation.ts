import assert from "node:assert/strict";
import { evaluatePlayerContractPreference } from "../../src/lib/play-gm/evaluatePlayerContractPreference";

const input = {
  playerId: 100,
  age: 28,
  years: 3,
  annualSalaryMillions: 20,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  playingTimeScore: 75,
  competitivenessScore: 75,
  familiarityScore: 75,
};

const baseline = evaluatePlayerContractPreference(input);

assert.equal(baseline.overallScore, 75);
assert.equal(baseline.totalValueMillions, 60);
assert.equal(baseline.marketTotalMillions, 60);

console.log("Market-value contract evaluated correctly: PASS");

const higherSalary = evaluatePlayerContractPreference({
  ...input,
  annualSalaryMillions: 22,
});

assert.ok(higherSalary.overallScore > baseline.overallScore);

console.log("Higher salary increases attractiveness: PASS");

const longerContract = evaluatePlayerContractPreference({
  ...input,
  years: 5,
});

assert.ok(longerContract.overallScore > baseline.overallScore);

console.log("Longer contract security rewarded: PASS");

const playingTime = evaluatePlayerContractPreference({
  ...input,
  playingTimeScore: 100,
});

assert.ok(playingTime.overallScore > baseline.overallScore);

console.log("Playing opportunities influence decisions: PASS");

const contender = evaluatePlayerContractPreference({
  ...input,
  competitivenessScore: 100,
});

assert.ok(contender.overallScore > baseline.overallScore);

console.log("Team competitiveness influences decisions: PASS");

const familiar = evaluatePlayerContractPreference({
  ...input,
  familiarityScore: 100,
});

assert.ok(familiar.overallScore > baseline.overallScore);

console.log("Organizational familiarity influences decisions: PASS");

const lowerPayBetterFit = evaluatePlayerContractPreference({
  ...input,
  annualSalaryMillions: 19,
  playingTimeScore: 100,
  competitivenessScore: 100,
  familiarityScore: 100,
});

assert.ok(
  lowerPayBetterFit.overallScore > baseline.overallScore
);

console.log("Lower-paying offer can be preferred: PASS");

const expensive = evaluatePlayerContractPreference({
  ...input,
  years: 10,
  annualSalaryMillions: 80,
  playingTimeScore: 100,
  competitivenessScore: 100,
  familiarityScore: 100,
});

assert.equal(expensive.overallScore, 100);

console.log("Contract attractiveness bounded at 100: PASS");

assert.deepEqual(
  baseline,
  evaluatePlayerContractPreference(input)
);

console.log("Contract evaluation deterministic: PASS");

assert.throws(() =>
  evaluatePlayerContractPreference({
    ...input,
    years: 0,
  })
);

assert.throws(() =>
  evaluatePlayerContractPreference({
    ...input,
    marketAnnualSalaryMillions: 0,
  })
);

assert.throws(() =>
  evaluatePlayerContractPreference({
    ...input,
    playingTimeScore: 101,
  })
);

console.log("Invalid contract evaluation inputs rejected: PASS");

console.log("\nPLAYER CONTRACT EVALUATION TESTS: PASS");
