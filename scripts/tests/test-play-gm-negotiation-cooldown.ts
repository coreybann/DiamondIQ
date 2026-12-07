import assert from "node:assert/strict";
import { generateAINegotiationCooldown } from "../../src/lib/play-gm/generateAINegotiationCooldown";

const initial = generateAINegotiationCooldown(
  147, 100
);

assert.ok(Number.isInteger(initial));
assert.ok(initial >= 2 && initial <= 5);

console.log("Valid negotiation cooldown generated: PASS");

assert.equal(
  initial,
  generateAINegotiationCooldown(147, 100)
);

console.log("Negotiation cooldown deterministic: PASS");

const teamVariations = new Set(
  Array.from({ length: 30 }, (_, index) =>
    generateAINegotiationCooldown(
      108 + index, 100
    )
  )
);

assert.ok(teamVariations.size > 1);

console.log("Team-specific cooldown variation: PASS");

const playerVariations = new Set(
  Array.from({ length: 100 }, (_, index) =>
    generateAINegotiationCooldown(
      147, index + 1
    )
  )
);

assert.ok(playerVariations.size > 1);

console.log("Player-specific cooldown variation: PASS");

for (let teamId = 108; teamId <= 158; teamId++) {
  for (let playerId = 1; playerId <= 100; playerId++) {
    const cooldown = generateAINegotiationCooldown(
      teamId,
      playerId
    );

    assert.ok(Number.isInteger(cooldown));
    assert.ok(cooldown >= 2 && cooldown <= 5);
  }
}

console.log("Cooldown bounds validated across 5,100 pairings: PASS");

for (const invalidId of [
  0, -1, 1.5, Infinity, NaN
]) {
  assert.throws(() =>
    generateAINegotiationCooldown(invalidId, 100)
  );

  assert.throws(() =>
    generateAINegotiationCooldown(147, invalidId)
  );
}

console.log("Invalid team and player IDs rejected: PASS");

console.log("AI NEGOTIATION COOLDOWN TESTS: PASS");
