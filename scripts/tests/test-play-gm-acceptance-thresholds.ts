import assert from "node:assert/strict";
import { generatePlayerAcceptanceThresholds } from "../../src/lib/play-gm/generatePlayerAcceptanceThresholds";

const exploring = generatePlayerAcceptanceThresholds(
  100, "exploring-market"
);

const active = generatePlayerAcceptanceThresholds(
  100, "active-negotiations"
);

const decision = generatePlayerAcceptanceThresholds(
  100, "decision-window"
);

const extended = generatePlayerAcceptanceThresholds(
  100, "extended-negotiations"
);

assert.equal(exploring.canAccept, false);

console.log("Early acceptance prevented: PASS");

assert.equal(active.canAccept, true);
assert.equal(decision.canAccept, true);
assert.equal(extended.canAccept, true);

console.log("Acceptance enabled in later stages: PASS");

assert.ok(
  exploring.acceptanceScore >
  active.acceptanceScore
);

assert.ok(
  active.acceptanceScore >
  decision.acceptanceScore
);

assert.ok(
  decision.acceptanceScore >
  extended.acceptanceScore
);

console.log("Acceptance thresholds decrease over time: PASS");

for (const profile of [
  exploring, active, decision, extended
]) {
  assert.ok(
    profile.acceptanceScore >
    profile.negotiationScore
  );

  assert.ok(
    profile.negotiationScore >
    profile.minimumConsiderationScore
  );

  assert.ok(profile.acceptanceScore <= 100);
  assert.ok(profile.minimumConsiderationScore >= 0);
}

console.log("Threshold hierarchy validated: PASS");

const variations = new Set(
  Array.from({ length: 100 }, (_, index) =>
    generatePlayerAcceptanceThresholds(
      index + 1,
      "decision-window"
    ).acceptanceScore
  )
);

assert.ok(variations.size > 1);

console.log("Individual player expectations confirmed: PASS");

for (let id = 1; id <= 1000; id++) {
  const result = generatePlayerAcceptanceThresholds(
    id, "decision-window"
  );

  assert.ok(result.acceptanceScore >= 69);
  assert.ok(result.acceptanceScore <= 77);
}

console.log("Individual variation remains bounded: PASS");

assert.deepEqual(
  decision,
  generatePlayerAcceptanceThresholds(
    100, "decision-window"
  )
);

console.log("Acceptance thresholds deterministic: PASS");

assert.throws(() =>
  generatePlayerAcceptanceThresholds(
    0, "decision-window"
  )
);

assert.throws(() =>
  generatePlayerAcceptanceThresholds(
    -1, "decision-window"
  )
);

assert.throws(() =>
  generatePlayerAcceptanceThresholds(
    1.5, "decision-window"
  )
);

console.log("Invalid player IDs rejected: PASS");

console.log("PLAYER ACCEPTANCE THRESHOLD TESTS: PASS");
