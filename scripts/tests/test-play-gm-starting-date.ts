import assert from "node:assert/strict";
import { getFranchiseStartingDate } from "../../src/lib/play-gm/getFranchiseStartingDate";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-14T15:00:00Z",
  currentDate: "2026-11-14",
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
};

assert.equal(
  getFranchiseStartingDate(universe),
  "2026-11-14"
);
console.log("Unchanged legacy franchise: PASS");

assert.equal(
  getFranchiseStartingDate({
    ...universe,
    currentDate: "2026-12-01",
  }),
  null
);
console.log("Advanced legacy franchise protected: PASS");

assert.equal(
  getFranchiseStartingDate({
    ...universe,
    startingDate: "2026-11-14",
    currentDate: "2027-06-01",
  }),
  "2026-11-14"
);
console.log("Original starting date preserved: PASS");

console.log("STARTING DATE TESTS PASS");

assert.equal(
  getFranchiseStartingDate({
    ...universe,
    initializedAt: "2026-11-15T21:34:08.025Z",
    currentDate: "2026-11-14",
  }),
  "2026-11-14"
);
console.log("Original Yankees legacy starting date: PASS");
