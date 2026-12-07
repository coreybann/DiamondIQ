import assert from "node:assert/strict";
import { evaluatePlayerContractDecision } from "../../src/lib/play-gm/evaluatePlayerContractDecision";

const startDate = "2026-11-14";

function evaluate(days: number, score: number | null) {
  const date = new Date(
    `${startDate}T00:00:00.000Z`
  );

  date.setUTCDate(date.getUTCDate() + days);

  return evaluatePlayerContractDecision({
    playerId: 100,
    age: 29,
    marketAnnualSalaryMillions: 20,
    negotiationStartDate: startDate,
    currentDate: date.toISOString().slice(0, 10),
    preferredOfferScore: score,
  });
}

const initial = evaluate(0, 100);

assert.equal(initial.decision, "wait");

console.log("Premature acceptance prevented: PASS");

const activeDays = initial.timing.minimumWaitDays;
const decisionDays = initial.timing.preferredDecisionDays;
const extendedDays = initial.timing.extendedDecisionDays;

assert.equal(
  evaluate(activeDays, 100).decision,
  "accept"
);

console.log("Exceptional early offer accepted: PASS");

const active = evaluate(activeDays, 80);

assert.equal(
  evaluate(
    activeDays,
    active.thresholds.acceptanceScore - 5
  ).decision,
  "negotiate"
);

console.log("Competitive offer triggers negotiation: PASS");

assert.equal(
  evaluate(
    activeDays,
    active.thresholds.negotiationScore - 5
  ).decision,
  "wait"
);

console.log("Insufficient offer triggers waiting: PASS");

assert.equal(
  evaluate(activeDays, 20).decision,
  "reject"
);

console.log("Uncompetitive offer rejected: PASS");

assert.equal(
  evaluate(decisionDays, null).decision,
  "wait"
);

console.log("Player without offers remains available: PASS");

assert.equal(
  evaluate(activeDays, 78).decision,
  "negotiate"
);

assert.equal(
  evaluate(decisionDays, 78).decision,
  "accept"
);

console.log("Player expectations adjust over time: PASS");

assert.equal(
  evaluate(extendedDays, 70).decision,
  "accept"
);

console.log("Extended negotiation flexibility confirmed: PASS");

assert.equal(
  evaluate(
    activeDays,
    active.thresholds.acceptanceScore
  ).decision,
  "accept"
);

console.log("Exact acceptance threshold validated: PASS");

assert.equal(
  evaluate(
    activeDays,
    active.thresholds.negotiationScore
  ).decision,
  "negotiate"
);

console.log("Exact negotiation threshold validated: PASS");

assert.deepEqual(
  evaluate(decisionDays, 78),
  evaluate(decisionDays, 78)
);

console.log("Player decisions deterministic: PASS");

for (const invalidScore of [
  -1, 101, Infinity, NaN
]) {
  assert.throws(() =>
    evaluate(activeDays, invalidScore)
  );
}

console.log("Invalid preference scores rejected: PASS");

console.log("PLAYER CONTRACT DECISION TESTS: PASS");
