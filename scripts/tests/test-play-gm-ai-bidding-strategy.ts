import assert from "node:assert/strict";
import { generateAIBiddingStrategy } from "../../src/lib/play-gm/generateAIBiddingStrategy";

const input = {
  teamId: 147,
  playerId: 100,
  fitScore: 80,
  financialFlexibilityScore: 70,
};

const initial = generateAIBiddingStrategy(input);

assert.ok(initial.aggressionScore >= 0);
assert.ok(initial.aggressionScore <= 100);
assert.ok(initial.biddingMultiplier >= 1.005);
assert.ok(initial.biddingMultiplier <= 1.035);

console.log("Valid bidding strategy generated: PASS");

assert.deepEqual(
  generateAIBiddingStrategy(input),
  initial
);

console.log("Bidding strategy deterministic: PASS");

const teams = new Set(
  Array.from({ length: 30 }, (_, index) =>
    generateAIBiddingStrategy({
      ...input,
      teamId: 108 + index,
    }).biddingMultiplier
  )
);

assert.ok(teams.size > 1);

console.log("Team-specific bidding variation: PASS");

const players = new Set(
  Array.from({ length: 100 }, (_, index) =>
    generateAIBiddingStrategy({
      ...input,
      playerId: index + 1,
    }).biddingMultiplier
  )
);

assert.ok(players.size > 1);

console.log("Player-specific bidding variation: PASS");

const highFit = generateAIBiddingStrategy({
  ...input,
  fitScore: 100,
});

const lowFit = generateAIBiddingStrategy({
  ...input,
  fitScore: 20,
});

assert.ok(
  highFit.biddingMultiplier >
  lowFit.biddingMultiplier
);

console.log("Stronger player fit increases bidding aggression: PASS");

const highFlexibility = generateAIBiddingStrategy({
  ...input,
  financialFlexibilityScore: 100,
});

const lowFlexibility = generateAIBiddingStrategy({
  ...input,
  financialFlexibilityScore: 0,
});

assert.ok(
  highFlexibility.biddingMultiplier >
  lowFlexibility.biddingMultiplier
);

console.log("Financial flexibility influences bidding aggression: PASS");

const conservative = generateAIBiddingStrategy({
  ...input,
  fitScore: 0,
  financialFlexibilityScore: 0,
});

const aggressive = generateAIBiddingStrategy({
  ...input,
  fitScore: 100,
  financialFlexibilityScore: 100,
});

assert.equal(conservative.strategy, "conservative");
assert.equal(aggressive.strategy, "aggressive");

console.log("Bidding strategy classifications validated: PASS");

for (let teamId = 108; teamId <= 158; teamId++) {
  for (let playerId = 1; playerId <= 100; playerId++) {
    for (const score of [0, 25, 50, 75, 100]) {
      const result = generateAIBiddingStrategy({
        teamId,
        playerId,
        fitScore: score,
        financialFlexibilityScore: score,
      });

      assert.ok(result.aggressionScore >= 0);
      assert.ok(result.aggressionScore <= 100);
      assert.ok(result.biddingIncrementPercent >= 0.5);
      assert.ok(result.biddingIncrementPercent <= 3.5);
      assert.ok(result.biddingMultiplier >= 1.005);
      assert.ok(result.biddingMultiplier <= 1.035);
    }
  }
}

console.log("Bidding bounds validated across 25,500 scenarios: PASS");

for (const invalid of [
  { teamId: 0 },
  { teamId: 1.5 },
  { playerId: -1 },
  { playerId: Infinity },
  { fitScore: -1 },
  { fitScore: 101 },
  { financialFlexibilityScore: NaN },
  { financialFlexibilityScore: 101 },
]) {
  assert.throws(() =>
    generateAIBiddingStrategy({
      ...input,
      ...invalid,
    })
  );
}

console.log("Invalid bidding strategy inputs rejected: PASS");

console.log("\nAI BIDDING STRATEGY TESTS: PASS");
