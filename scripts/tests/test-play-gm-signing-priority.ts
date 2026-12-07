import assert from "node:assert/strict";
import {
  calculatePlayerSigningPriority,
} from "../../src/lib/play-gm/calculatePlayerSigningPriority";

const input = {
  playerId: 100,
  preferredOfferScore: 80,
  acceptanceThreshold: 70,
  elapsedNegotiationDays: 30,
  marketAnnualSalaryMillions: 20,
  pendingOfferCount: 3,
};

const before = structuredClone(input);

const baseline = calculatePlayerSigningPriority(input);

assert.equal(baseline.priorityScore, 62.25);
assert.equal(baseline.acceptanceMargin, 10);
assert.equal(baseline.meetsAcceptanceThreshold, true);

console.log("Baseline signing priority correctly calculated: PASS");

const strongerOffer = calculatePlayerSigningPriority({
  ...input,
  preferredOfferScore: 90,
});

assert.ok(
  strongerOffer.priorityScore > baseline.priorityScore
);

console.log("Stronger player acceptance increases priority: PASS");

const longerNegotiation = calculatePlayerSigningPriority({
  ...input,
  elapsedNegotiationDays: 50,
});

assert.ok(
  longerNegotiation.priorityScore > baseline.priorityScore
);

console.log("Longer negotiations increase signing priority: PASS");

const higherValue = calculatePlayerSigningPriority({
  ...input,
  marketAnnualSalaryMillions: 35,
});

assert.ok(
  higherValue.priorityScore > baseline.priorityScore
);

console.log("Higher market value increases signing priority: PASS");

const competitiveMarket = calculatePlayerSigningPriority({
  ...input,
  pendingOfferCount: 5,
});

assert.ok(
  competitiveMarket.priorityScore > baseline.priorityScore
);

console.log("Competitive contract markets increase priority: PASS");

const belowThreshold = calculatePlayerSigningPriority({
  ...input,
  preferredOfferScore: 60,
});

assert.equal(
  belowThreshold.meetsAcceptanceThreshold,
  false
);

assert.ok(
  belowThreshold.priorityScore < baseline.priorityScore
);

console.log("Unsatisfied player expectations correctly identified: PASS");

const exactThreshold = calculatePlayerSigningPriority({
  ...input,
  preferredOfferScore: 70,
});

assert.equal(exactThreshold.acceptanceMargin, 0);
assert.equal(exactThreshold.meetsAcceptanceThreshold, true);
assert.equal(exactThreshold.scores.readiness, 50);

console.log("Exact acceptance threshold correctly handled: PASS");

const maximum = calculatePlayerSigningPriority({
  ...input,
  preferredOfferScore: 100,
  acceptanceThreshold: 60,
  elapsedNegotiationDays: 120,
  marketAnnualSalaryMillions: 80,
  pendingOfferCount: 20,
});

assert.equal(maximum.priorityScore, 100);

assert.ok(
  Object.values(maximum.scores).every(
    score => score === 100
  )
);

console.log("Signing priority scores correctly capped: PASS");

const minimum = calculatePlayerSigningPriority({
  ...input,
  preferredOfferScore: 0,
  acceptanceThreshold: 100,
  elapsedNegotiationDays: 0,
  marketAnnualSalaryMillions: 0.8,
  pendingOfferCount: 1,
});

assert.equal(minimum.scores.readiness, 0);
assert.equal(minimum.scores.duration, 0);
assert.ok(minimum.priorityScore >= 0);

console.log("Low-priority signing scenarios correctly handled: PASS");

const differentPlayer = calculatePlayerSigningPriority({
  ...input,
  playerId: 999999,
});

assert.equal(
  differentPlayer.priorityScore,
  baseline.priorityScore
);

console.log("Player IDs do not influence signing priority: PASS");

assert.deepEqual(
  calculatePlayerSigningPriority(input),
  baseline
);

console.log("Signing priority calculations are deterministic: PASS");

const invalidInputs = [
  { playerId: 0 },
  { preferredOfferScore: 101 },
  { preferredOfferScore: NaN },
  { acceptanceThreshold: -1 },
  { elapsedNegotiationDays: -1 },
  { elapsedNegotiationDays: 1.5 },
  { marketAnnualSalaryMillions: 0 },
  { marketAnnualSalaryMillions: Infinity },
  { pendingOfferCount: 0 },
  { pendingOfferCount: 1.5 },
];

for (const invalid of invalidInputs) {
  assert.throws(() =>
    calculatePlayerSigningPriority({
      ...input,
      ...invalid,
    })
  );
}

console.log("Invalid signing priority inputs rejected: PASS");

assert.deepEqual(input, before);

console.log("Original signing priority inputs unchanged: PASS");

console.log("\nPLAYER SIGNING PRIORITY TESTS: PASS");
