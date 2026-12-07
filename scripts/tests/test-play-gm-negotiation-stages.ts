import assert from "node:assert/strict";
import { evaluatePlayerNegotiationStage } from "../../src/lib/play-gm/evaluatePlayerNegotiationStage";

const startDate = "2026-11-14";

function evaluate(days: number) {
  const date = new Date(
    `${startDate}T00:00:00.000Z`
  );

  date.setUTCDate(date.getUTCDate() + days);

  return evaluatePlayerNegotiationStage(
    100,
    29,
    20,
    startDate,
    date.toISOString().slice(0, 10)
  );
}

const initial = evaluate(0);

assert.equal(initial.stage, "exploring-market");
assert.equal(initial.canConsiderAcceptance, false);
assert.equal(initial.elapsedDays, 0);

console.log("Initial market exploration: PASS");

const beforeActive = evaluate(
  initial.minimumWaitDays - 1
);

assert.equal(beforeActive.stage, "exploring-market");
assert.equal(beforeActive.daysUntilActiveNegotiations, 1);

console.log("Market exploration boundary: PASS");

const active = evaluate(initial.minimumWaitDays);

assert.equal(active.stage, "active-negotiations");
assert.equal(active.canConsiderAcceptance, true);
assert.equal(active.daysUntilActiveNegotiations, 0);
assert.equal(active.preferredDecisionWindowReached, false);

console.log("Active negotiations begin correctly: PASS");

const beforeDecision = evaluate(
  initial.preferredDecisionDays - 1
);

assert.equal(beforeDecision.stage, "active-negotiations");
assert.equal(beforeDecision.daysUntilDecisionWindow, 1);

console.log("Active negotiation boundary: PASS");

const decision = evaluate(
  initial.preferredDecisionDays
);

assert.equal(decision.stage, "decision-window");
assert.equal(decision.preferredDecisionWindowReached, true);
assert.equal(decision.daysUntilDecisionWindow, 0);

console.log("Decision window begins correctly: PASS");

const beforeExtended = evaluate(
  initial.extendedDecisionDays - 1
);

assert.equal(beforeExtended.stage, "decision-window");
assert.equal(beforeExtended.daysUntilExtendedNegotiations, 1);

console.log("Decision window boundary: PASS");

const extended = evaluate(
  initial.extendedDecisionDays
);

assert.equal(extended.stage, "extended-negotiations");
assert.equal(extended.daysUntilExtendedNegotiations, 0);

console.log("Extended negotiations begin correctly: PASS");

const prolonged = evaluate(150);

assert.equal(prolonged.stage, "extended-negotiations");
assert.equal(prolonged.daysUntilActiveNegotiations, 0);
assert.equal(prolonged.daysUntilDecisionWindow, 0);
assert.equal(prolonged.daysUntilExtendedNegotiations, 0);

console.log("Prolonged negotiations handled: PASS");

assert.deepEqual(evaluate(20), evaluate(20));

console.log("Negotiation stages deterministic: PASS");

assert.throws(() =>
  evaluatePlayerNegotiationStage(
    100,
    29,
    20,
    startDate,
    "2026-11-13"
  )
);

console.log("Invalid calendar progression rejected: PASS");

console.log("PLAYER NEGOTIATION STAGE TESTS: PASS");
