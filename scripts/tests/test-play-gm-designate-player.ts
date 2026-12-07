import assert from "node:assert/strict";
import { designatePlayerForAssignment } from "../../src/lib/play-gm/designatePlayerForAssignment";
import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

const player: GMPlayer = {
  id: 100,
  name: "Test Player",
  age: 29,
  position: "RP",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "active",
  onFortyMan: true,
  onActiveRoster: true,
  salaryMillions: 3.5,
  salaryType: "listed",
  contractStatus: "Under contract",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-29T00:00:00.000Z",
  currentDate: "2026-12-01",
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 250,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 200,
      payrollKnown: true,
    },
  ],
  players: [player],
  transactions: [],
};

const before = structuredClone(universe);

const updated = designatePlayerForAssignment(
  universe,
  147,
  100
);

const designated = updated.players.find(
  player => player.id === 100
)!;

assert.equal(
  designated.rosterStatus,
  "designated-for-assignment"
);
console.log("DFA roster status updated: PASS");

assert.equal(designated.onFortyMan, false);
console.log("40-man roster spot cleared: PASS");

assert.equal(designated.onActiveRoster, false);
console.log("Active roster spot cleared: PASS");

assert.equal(designated.organizationId, 147);
assert.deepEqual(updated.teams[0].playerIds, [100]);
console.log("Organizational ownership preserved: PASS");

assert.equal(designated.salaryMillions, 3.5);
assert.equal(designated.salaryType, "listed");
assert.equal(designated.contractStatus, "Under contract");
console.log("Salary and contract preserved: PASS");

assert.deepEqual(updated.teams, universe.teams);
console.log("Team payroll remains unchanged: PASS");

assert.equal(updated.transactions.length, 1);
assert.equal(updated.transactions[0].type, "roster-move");
assert.equal(updated.transactions[0].date, universe.currentDate);
assert.deepEqual(updated.transactions[0].teamIds, [147]);
assert.deepEqual(updated.transactions[0].playerIds, [100]);
console.log("DFA transaction recorded: PASS");

assert.throws(
  () => designatePlayerForAssignment(universe, 111, 100),
  /does not belong/
);
console.log("Other organization player protected: PASS");

assert.throws(
  () => designatePlayerForAssignment(universe, 999, 100),
  /Organization not found/
);
console.log("Invalid organization rejected: PASS");

assert.throws(
  () => designatePlayerForAssignment(universe, 147, 999),
  /Player not found/
);
console.log("Invalid player rejected: PASS");

assert.throws(
  () => designatePlayerForAssignment(updated, 147, 100),
  /already designated/
);
console.log("Duplicate DFA rejected: PASS");

const minorLeagueUniverse = structuredClone(universe);

minorLeagueUniverse.players[0].rosterStatus = "minor-league";
minorLeagueUniverse.players[0].onFortyMan = false;
minorLeagueUniverse.players[0].onActiveRoster = false;

assert.throws(
  () => designatePlayerForAssignment(
    minorLeagueUniverse,
    147,
    100
  ),
  /not on the 40-man roster/
);
console.log("Non-40-man player rejected: PASS");

assert.deepEqual(universe, before);
console.log("Original universe preserved: PASS");

console.log("\nDFA TRANSACTION TESTS: PASS");
