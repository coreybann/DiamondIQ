import assert from "node:assert/strict";
import { evaluateAIPlayerContractDemand } from "../../src/lib/play-gm/evaluateAIPlayerContractDemand";
import { evaluatePlayerContractDecision } from "../../src/lib/play-gm/evaluatePlayerContractDecision";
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

const decisionInput = {
  playerId: 100,
  age: 29,
  marketAnnualSalaryMillions: 20,
  negotiationStartDate: "2026-11-14",
  currentDate: "2026-12-29",
  preferredOfferScore:
    evaluatePlayerContractPreference(
      currentPreference
    ).overallScore,
};

const decision =
  evaluatePlayerContractDecision(decisionInput);

assert.equal(decision.decision, "negotiate");

const input = {
  decision,
  currentPreference,
  maximumAnnualSalaryMillions: 30,
};

const before = structuredClone(input);

const result = evaluateAIPlayerContractDemand(input);

assert.equal(result.shouldCounter, true);
assert.equal(result.demand.shouldRequestImprovement, true);

console.log("Active player demands correctly evaluated: PASS");

assert.ok(result.contractOptions!.optionCount > 0);

console.log("Feasible counteroffer options generated: PASS");

assert.ok(
  result.contractOptions!.options.every(
    option =>
      option.projectedPreferenceScore >=
      decision.thresholds.acceptanceScore
  )
);

console.log("All options satisfy player acceptance expectations: PASS");

assert.ok(
  result.contractOptions!.options.every(
    option => option.annualSalaryMillions <= 30
  )
);

console.log("AI annual salary limits enforced: PASS");

assert.equal(
  result.lengthLimit.maximumContractYears,
  5
);

assert.ok(
  result.contractOptions!.options.every(
    option => option.years <= 5
  )
);

console.log("Market-based contract length limits enforced: PASS");

const veteranPreference = {
  ...currentPreference,
  age: 38,
};

const veteranDecision =
  evaluatePlayerContractDecision({
    ...decisionInput,
    age: 38,
    preferredOfferScore:
      evaluatePlayerContractPreference(
        veteranPreference
      ).overallScore,
  });

const veteran = evaluateAIPlayerContractDemand({
  ...input,
  decision: veteranDecision,
  currentPreference: veteranPreference,
});

assert.equal(
  veteran.lengthLimit.maximumContractYears,
  3
);

assert.equal(
  veteran.lengthLimit.canIncreaseContractLength,
  false
);

console.log("Veteran contract extensions restricted: PASS");

const restricted = evaluateAIPlayerContractDemand({
  ...input,
  maximumAnnualSalaryMillions: 19,
});

assert.equal(restricted.shouldCounter, false);
assert.equal(restricted.contractOptions?.optionCount, 0);

console.log("Unaffordable player demands prevented: PASS");

const capped = evaluateAIPlayerContractDemand({
  ...input,
  maximumAnnualSalaryMillions: 150,
});

assert.equal(capped.maximumAnnualSalaryMillions, 100);

console.log("Absolute annual salary ceiling enforced: PASS");

const exploring = evaluateAIPlayerContractDemand({
  ...input,
  decision: evaluatePlayerContractDecision({
    ...decisionInput,
    currentDate: decisionInput.negotiationStartDate,
  }),
});

assert.equal(exploring.shouldCounter, false);
assert.equal(exploring.contractOptions, null);

console.log("Premature player counteroffers prevented: PASS");

assert.throws(() =>
  evaluateAIPlayerContractDemand({
    ...input,
    decision: {
      ...decision,
      playerId: 999,
    },
  })
);

console.log("Mismatched player identities rejected: PASS");

assert.throws(() =>
  evaluateAIPlayerContractDemand({
    ...input,
    decision: {
      ...decision,
      preferredOfferScore:
        decisionInput.preferredOfferScore - 1,
    },
  })
);

console.log("Mismatched preference scores rejected: PASS");

for (const maximumAnnualSalaryMillions of [
  0, -1, Infinity, NaN
]) {
  assert.throws(() =>
    evaluateAIPlayerContractDemand({
      ...input,
      maximumAnnualSalaryMillions,
    })
  );
}

console.log("Invalid financial limits rejected: PASS");

assert.deepEqual(input, before);

console.log("Original negotiation inputs unchanged: PASS");

console.log("\nAI PLAYER CONTRACT DEMAND TESTS: PASS");
