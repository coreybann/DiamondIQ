import assert from "node:assert/strict";

import {
  GM_MINOR_LEAGUE_LEVELS,
  createMinorLeagueSimulationState,
} from "../../src/lib/play-gm/minorLeagueSimulationTypes";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

assert.deepEqual(
  GM_MINOR_LEAGUE_LEVELS,
  ["AAA", "AA", "High-A", "Single-A"]
);
pass("Four supported minor league levels");

const state = createMinorLeagueSimulationState(
  2027,
  "2026-12-06"
);

assert.equal(state.modelVersion, 1);
pass("Versioned simulation state");

assert.equal(state.season, 2027);
pass("Championship season preserved");

assert.equal(state.initializedDate, "2026-12-06");
pass("Initialization date preserved");

assert.equal(state.lastSimulatedDate, null);
pass("No premature simulation date");

for (const key of [
  "assignments",
  "statistics",
  "affiliateRecords",
  "processedDates",
] as const) {
  assert.deepEqual(state[key], []);
  pass("Empty " + key);
}

const second = createMinorLeagueSimulationState(
  2027,
  "2026-12-06"
);

assert.notEqual(state, second);
assert.notEqual(state.statistics, second.statistics);
assert.notEqual(state.assignments, second.assignments);
pass("Independent franchise states");

for (const season of [
  0, -1, 2027.5, NaN, Infinity, 10000
]) {
  assert.throws(() =>
    createMinorLeagueSimulationState(
      season,
      "2026-12-06"
    )
  );
}
pass("Invalid seasons rejected");

for (const date of [
  "",
  "invalid",
  "2027-02-30",
  "2027-13-01",
  "2027-04-31",
  "2027-1-1",
  "2027-01-01T00:00:00Z",
]) {
  assert.throws(() =>
    createMinorLeagueSimulationState(2027, date)
  );
}
pass("Invalid dates rejected");

assert.doesNotThrow(() =>
  createMinorLeagueSimulationState(
    2028,
    "2028-02-29"
  )
);
pass("Valid leap day accepted");

assert.equal(
  JSON.stringify(state),
  JSON.stringify(JSON.parse(JSON.stringify(state)))
);
pass("Save serialization compatibility");

console.log();
console.log("TESTS PASSED: " + passed + "/14");
console.log("MINOR LEAGUE SIMULATION FOUNDATION: PASS");
