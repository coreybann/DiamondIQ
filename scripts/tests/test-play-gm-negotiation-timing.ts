import assert from "node:assert/strict";
import { generatePlayerNegotiationTiming } from "../../src/lib/play-gm/generatePlayerNegotiationTiming";

const elite = generatePlayerNegotiationTiming(100, 29, 30);
const premium = generatePlayerNegotiationTiming(100, 29, 20);
const established = generatePlayerNegotiationTiming(100, 29, 10);
const depth = generatePlayerNegotiationTiming(100, 29, 2);

assert.equal(elite.marketTier, "elite");
assert.equal(premium.marketTier, "premium");
assert.equal(established.marketTier, "established");
assert.equal(depth.marketTier, "depth");

console.log("Market tiers classified correctly: PASS");

assert.ok(
  elite.minimumWaitDays >
  premium.minimumWaitDays
);

assert.ok(
  premium.minimumWaitDays >
  established.minimumWaitDays
);

assert.ok(
  established.minimumWaitDays >
  depth.minimumWaitDays
);

console.log("Market value affects negotiation timing: PASS");

const young = generatePlayerNegotiationTiming(100, 25, 20);
const veteran = generatePlayerNegotiationTiming(100, 37, 20);

assert.ok(
  young.minimumWaitDays >
  veteran.minimumWaitDays
);

console.log("Age adjustments applied: PASS");

for (const profile of [
  elite, premium, established, depth, young, veteran
]) {
  assert.ok(profile.minimumWaitDays >= 2);
  assert.ok(
    profile.preferredDecisionDays >
    profile.minimumWaitDays
  );
  assert.ok(
    profile.extendedDecisionDays >
    profile.preferredDecisionDays
  );
}

console.log("Negotiation windows ordered correctly: PASS");

const variations = new Set(
  Array.from({ length: 100 }, (_, index) =>
    generatePlayerNegotiationTiming(
      index + 1, 29, 20
    ).preferredDecisionDays
  )
);

assert.ok(variations.size > 1);

console.log("Individual player variation confirmed: PASS");

assert.deepEqual(
  premium,
  generatePlayerNegotiationTiming(100, 29, 20)
);

console.log("Negotiation timing deterministic: PASS");

const unknownAge = generatePlayerNegotiationTiming(
  100, null, 20
);

assert.equal(
  unknownAge.minimumWaitDays,
  premium.minimumWaitDays
);

console.log("Unknown player age handled: PASS");

assert.throws(() =>
  generatePlayerNegotiationTiming(0, 29, 20)
);

assert.throws(() =>
  generatePlayerNegotiationTiming(100, -1, 20)
);

assert.throws(() =>
  generatePlayerNegotiationTiming(100, 29, 0)
);

assert.throws(() =>
  generatePlayerNegotiationTiming(100, 29, Infinity)
);

console.log("Invalid inputs rejected: PASS");

assert.equal(
  generatePlayerNegotiationTiming(100, 29, 25).marketTier,
  "elite"
);

assert.equal(
  generatePlayerNegotiationTiming(100, 29, 15).marketTier,
  "premium"
);

assert.equal(
  generatePlayerNegotiationTiming(100, 29, 5).marketTier,
  "established"
);

console.log("Market tier boundaries validated: PASS");

console.log("PLAYER NEGOTIATION TIMING TESTS: PASS");
