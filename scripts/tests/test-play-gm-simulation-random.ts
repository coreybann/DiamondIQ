import assert from "node:assert/strict";
import {
  createSimulationRandom,
  createGameRandom,
  sampleWeightedOutcome,
} from "../../src/lib/play-gm/simulationRandom";

const first = createSimulationRandom("diamondiq");
const second = createSimulationRandom("diamondiq");

const sequence = Array.from(
  { length: 1000 }, () => first()
);

assert.deepEqual(
  sequence,
  Array.from({ length: 1000 }, () => second())
);
console.log("Identical seeds reproduce outcomes: PASS");

assert.ok(sequence.every(value => value >= 0 && value < 1));
console.log("Random number bounds: PASS");

const different = createSimulationRandom("different");

assert.notDeepEqual(
  sequence,
  Array.from({ length: 1000 }, () => different())
);
console.log("Different seeds produce variation: PASS");

const game1 = createGameRandom("franchise-1", 2027, "game-1");
const game2 = createGameRandom("franchise-1", 2027, "game-1");

assert.equal(game1(), game2());
console.log("Game-specific reproducibility: PASS");

assert.notEqual(
  createGameRandom("franchise-1", 2027, "game-1")(),
  createGameRandom("franchise-2", 2027, "game-1")()
);
console.log("Independent franchise randomness: PASS");

assert.notEqual(
  createGameRandom("franchise-1", 2027, "game-1")(),
  createGameRandom("franchise-1", 2027, "game-2")()
);
console.log("Independent game randomness: PASS");

const outcomes = [
  { value: "out", weight: 70 },
  { value: "hit", weight: 30 },
];

assert.equal(
  sampleWeightedOutcome(outcomes, () => 0.1),
  "out"
);

assert.equal(
  sampleWeightedOutcome(outcomes, () => 0.9),
  "hit"
);
console.log("Weighted outcome selection: PASS");

const random = createSimulationRandom("distribution-test");

let hits = 0;

for (let i = 0; i < 100000; i++) {
  if (sampleWeightedOutcome(outcomes, random) === "hit") {
    hits++;
  }
}

const rate = hits / 100000;

assert.ok(rate > 0.29 && rate < 0.31);

console.log(
  "Weighted distribution:",
  (rate * 100).toFixed(2) + "% (expected 30%): PASS"
);

assert.equal(
  sampleWeightedOutcome([
    { value: "impossible", weight: 0 },
    { value: "certain", weight: 1 },
  ], () => 0),
  "certain"
);
console.log("Zero-weight outcomes excluded: PASS");

assert.throws(() => createSimulationRandom(""));
assert.throws(() => createSimulationRandom(-1));
assert.throws(() => createSimulationRandom(NaN));
assert.throws(() => sampleWeightedOutcome([], random));
assert.throws(() => sampleWeightedOutcome([
  { value: "invalid", weight: -1 },
], random));
assert.throws(() => sampleWeightedOutcome([
  { value: "invalid", weight: 0 },
], random));

console.log("Invalid simulation inputs rejected: PASS");
console.log("ALL 10 SIMULATION RANDOMNESS CHECKS PASSED");
