import assert from "node:assert/strict";
import { generatePlayerContractPreferences } from "../../src/lib/play-gm/generatePlayerContractPreferences";

const player = generatePlayerContractPreferences(100, 28);

const total = Object.values(player.weights).reduce(
  (sum, weight) => sum + weight,
  0
);

assert.ok(Math.abs(total - 1) < 0.00000001);

console.log("Preference weights normalized: PASS");

assert.ok(
  Object.values(player.weights).every(
    weight => weight > 0 && weight < 1
  )
);

console.log("All preference weights valid: PASS");

assert.deepEqual(
  player,
  generatePlayerContractPreferences(100, 28)
);

console.log("Deterministic player preferences: PASS");

const different = generatePlayerContractPreferences(101, 28);

assert.notDeepEqual(player.weights, different.weights);

console.log("Individual player preferences: PASS");

const younger = generatePlayerContractPreferences(100, 24);
const older = generatePlayerContractPreferences(100, 34);

assert.ok(
  younger.weights.playingTime >
  older.weights.playingTime
);

console.log("Younger player playing-time preference: PASS");

assert.ok(
  older.weights.contractSecurity >
  younger.weights.contractSecurity
);

console.log("Veteran contract security preference: PASS");

assert.ok(
  older.weights.competitiveness >
  younger.weights.competitiveness
);

console.log("Veteran competitiveness preference: PASS");

const unknownAge = generatePlayerContractPreferences(100, null);
const defaultAge = generatePlayerContractPreferences(100, 29);

assert.deepEqual(
  unknownAge.weights,
  defaultAge.weights
);

console.log("Unknown player age handled: PASS");

assert.throws(() =>
  generatePlayerContractPreferences(-1, 28)
);

assert.throws(() =>
  generatePlayerContractPreferences(100, -1)
);

assert.throws(() =>
  generatePlayerContractPreferences(100, NaN)
);

console.log("Invalid player inputs rejected: PASS");

console.log("\nPLAYER CONTRACT PREFERENCE TESTS: PASS");
