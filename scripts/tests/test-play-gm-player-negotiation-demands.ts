import assert from "node:assert/strict";
import { evaluatePlayerContractDecision } from "../../src/lib/play-gm/evaluatePlayerContractDecision";
import { generatePlayerNegotiationDemand } from "../../src/lib/play-gm/generatePlayerNegotiationDemand";

const input = {
  playerId: 100,
  age: 29,
  marketAnnualSalaryMillions: 20,
  negotiationStartDate: "2026-11-14",
  currentDate: "2026-12-14",
  preferredOfferScore: null as number | null,
};

const baseline = evaluatePlayerContractDecision(input);
const thresholds = baseline.thresholds;

const negotiating = evaluatePlayerContractDecision({
  ...input,
  preferredOfferScore: thresholds.acceptanceScore - 5,
});

assert.equal(negotiating.decision, "negotiate");

const demand = generatePlayerNegotiationDemand(negotiating);

assert.equal(demand.shouldRequestImprovement, true);

console.log("Negotiating player requests improved terms: PASS");

assert.equal(demand.requestedImprovement, 5);

console.log("Required preference improvement calculated: PASS");

assert.equal(
  demand.requiredScore,
  thresholds.acceptanceScore
);

console.log("Individual acceptance threshold preserved: PASS");

assert.equal(demand.playerId, input.playerId);
assert.equal(demand.stage, negotiating.timing.stage);

console.log("Player identity and negotiation stage preserved: PASS");

const accepted = evaluatePlayerContractDecision({
  ...input,
  preferredOfferScore: thresholds.acceptanceScore,
});

assert.equal(accepted.decision, "accept");

assert.equal(
  generatePlayerNegotiationDemand(accepted)
    .shouldRequestImprovement,
  false
);

console.log("Satisfied players avoid unnecessary demands: PASS");

const exploring = evaluatePlayerContractDecision({
  ...input,
  currentDate: input.negotiationStartDate,
  preferredOfferScore: 75,
});

assert.equal(
  generatePlayerNegotiationDemand(exploring)
    .shouldRequestImprovement,
  false
);

console.log("Exploring players avoid premature demands: PASS");

assert.equal(
  generatePlayerNegotiationDemand(baseline)
    .shouldRequestImprovement,
  false
);

console.log("Players without offers do not issue demands: PASS");

const rejected = evaluatePlayerContractDecision({
  ...input,
  preferredOfferScore: 0,
});

assert.equal(rejected.decision, "reject");

assert.equal(
  generatePlayerNegotiationDemand(rejected)
    .shouldRequestImprovement,
  false
);

console.log("Rejected offers do not trigger counteroffer demands: PASS");

const waiting = evaluatePlayerContractDecision({
  ...input,
  preferredOfferScore:
    (thresholds.negotiationScore +
      thresholds.minimumConsiderationScore) / 2,
});

assert.equal(waiting.decision, "wait");

assert.equal(
  generatePlayerNegotiationDemand(waiting)
    .shouldRequestImprovement,
  false
);

console.log("Waiting players do not issue active demands: PASS");

const before = structuredClone(negotiating);

generatePlayerNegotiationDemand(negotiating);

assert.deepEqual(negotiating, before);

console.log("Original player decision unchanged: PASS");

console.log("\nPLAYER NEGOTIATION DEMAND TESTS: PASS");
