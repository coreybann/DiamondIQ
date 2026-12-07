import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializeTeamLineupConfigurations,
} from "../../src/lib/play-gm/initializeTeamLineupConfigurations";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  players: [],
  transactions: [],
  teams: Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    name: `Test Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: [],
    payrollMillions: 100,
    payrollKnown: true,
  })),
};

const snapshot = structuredClone(universe);

const initialized =
  initializeTeamLineupConfigurations(universe);

const configurations =
  initialized.teamLineupConfigurations!;

assert.equal(configurations.length, 30);
console.log("All 30 organizations initialized: PASS");

assert.equal(
  new Set(configurations.map(entry => entry.teamId)).size,
  30
);
console.log("Unique organization configurations: PASS");

assert.ok(configurations.every(entry =>
  entry.season === 2027 &&
  entry.updatedDate === universe.currentDate &&
  entry.modelVersion === 1
));
console.log("Season and date metadata: PASS");

assert.ok(configurations.every(entry =>
  entry.battingLineups.length === 2 &&
  entry.battingLineups[0].opponentHand === "L" &&
  entry.battingLineups[1].opponentHand === "R"
));
console.log("Separate handedness lineups: PASS");

assert.ok(configurations.every(entry =>
  entry.lineupManagement === "automatic" &&
  entry.pitchingManagement === "automatic"
));
console.log("Automatic management defaults: PASS");

assert.ok(configurations.every(entry =>
  entry.startingRotation.length === 0 &&
  entry.bullpen.length === 0 &&
  entry.battingLineups.every(lineup =>
    lineup.slots.length === 0
  )
));
console.log("No fabricated player assignments: PASS");

assert.deepEqual(universe, snapshot);
console.log("Original universe unchanged: PASS");

assert.deepEqual(initialized.teams, universe.teams);
assert.deepEqual(initialized.players, universe.players);
assert.deepEqual(
  initialized.transactions,
  universe.transactions
);
console.log("Roster and financial state preserved: PASS");

assert.equal(
  initializeTeamLineupConfigurations(initialized),
  initialized
);
console.log("Repeated initialization is idempotent: PASS");

const customized = structuredClone(initialized);

customized.teamLineupConfigurations![0]
  .lineupManagement = "manual";

customized.teamLineupConfigurations![0]
  .pitchingManagement = "manual";

assert.deepEqual(
  initializeTeamLineupConfigurations(customized),
  customized
);
console.log("Manual management preferences preserved: PASS");

const partial = structuredClone(customized);

partial.teamLineupConfigurations!.pop();

const repaired =
  initializeTeamLineupConfigurations(partial);

assert.equal(
  repaired.teamLineupConfigurations!.length,
  30
);

assert.deepEqual(
  repaired.teamLineupConfigurations![0],
  customized.teamLineupConfigurations![0]
);
console.log("Missing configurations restored safely: PASS");

const nextSeason =
  initializeTeamLineupConfigurations({
    ...customized,
    season: 2028,
    currentDate: "2027-10-30",
  });

assert.ok(
  nextSeason.teamLineupConfigurations!.every(
    entry => entry.season === 2028
  )
);

assert.equal(
  nextSeason.teamLineupConfigurations![0].lineupManagement,
  "manual"
);
console.log("Multi-season preferences preserved: PASS");

assert.throws(() =>
  initializeTeamLineupConfigurations({
    ...universe,
    teams: universe.teams.slice(0, 29),
  })
);
console.log("Incomplete league rejected: PASS");

const duplicate = structuredClone(initialized);

duplicate.teamLineupConfigurations!.push(
  duplicate.teamLineupConfigurations![0]
);

assert.throws(() =>
  initializeTeamLineupConfigurations(duplicate)
);
console.log("Duplicate configuration rejected: PASS");

const invalid = structuredClone(initialized);

invalid.teamLineupConfigurations![0].teamId = 999;

assert.throws(() =>
  initializeTeamLineupConfigurations(invalid)
);
console.log("Unknown organization rejected: PASS");

const future = structuredClone(initialized);

future.teamLineupConfigurations![0].season = 2029;

assert.throws(() =>
  initializeTeamLineupConfigurations(future)
);
console.log("Future-season configuration rejected: PASS");

console.log();
console.log("LINEUP INITIALIZATION: 16/16 PASS");
