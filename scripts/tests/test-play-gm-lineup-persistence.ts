import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "../../src/lib/play-gm/updateFranchiseUniverse";

import {
  getTeamLineupConfiguration,
  persistTeamLineupConfigurations,
} from "../../src/lib/play-gm/persistTeamLineupConfigurations";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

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

function pass(label: string) {
  console.log(label + ": PASS");
}

async function run() {
  const id = "lineup-persistence-test";

  const initial =
    getTeamLineupConfiguration(universe, 1);

  assert.equal(initial.teamId, 1);
  assert.equal(initial.lineupManagement, "automatic");
  pass("Existing save supports configuration retrieval");

  assert.equal(
    universe.teamLineupConfigurations,
    undefined
  );
  pass("Configuration retrieval does not mutate universe");

  assert.throws(() =>
    getTeamLineupConfiguration(universe, 999)
  );
  pass("Unknown organization rejected");

  await saveFranchise({
    id,
    name: "Lineup Persistence Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: universe.currentDate,
    currentSeason: universe.season,
    phase: "offseason",
    createdAt: universe.initializedAt,
    updatedAt: universe.initializedAt,
    universe,
  });

  const result =
    await persistTeamLineupConfigurations(id);

  assert.equal(result.changed, true);
  pass("Legacy franchise configuration migration");

  const saved = await getFranchise(id);

  assert.ok(saved?.universe);

  assert.equal(
    saved.universe.teamLineupConfigurations!.length,
    30
  );
  pass("All 30 configurations persisted");

  assert.deepEqual(
    saved.universe.teams,
    universe.teams
  );

  assert.deepEqual(
    saved.universe.players,
    universe.players
  );

  assert.deepEqual(
    saved.universe.transactions,
    universe.transactions
  );
  pass("Roster and financial state preserved");

  assert.equal(
    saved.currentDate,
    universe.currentDate
  );

  assert.equal(saved.currentSeason, 2027);
  assert.equal(saved.phase, "offseason");
  pass("Franchise calendar preserved");

  const repeated =
    await persistTeamLineupConfigurations(id);

  assert.equal(repeated.changed, false);

  assert.equal(
    repeated.franchise.revision,
    saved.revision
  );
  pass("Repeated persistence avoids unnecessary writes");

  await updateFranchiseUniverse(
    id,
    current => ({
      ...current,
      teamLineupConfigurations:
        current.teamLineupConfigurations!.map(entry =>
          entry.teamId === 1
            ? {
                ...entry,
                lineupManagement: "manual",
                pitchingManagement: "manual",
              }
            : entry
        ),
    }),
    saved.revision ?? 0
  );

  const reopened = await getFranchise(id);

  assert.ok(reopened?.universe);

  const human = getTeamLineupConfiguration(
    reopened.universe,
    1
  );

  assert.equal(human.lineupManagement, "manual");
  assert.equal(human.pitchingManagement, "manual");
  pass("Manual preferences survive save and reload");

  const ai = getTeamLineupConfiguration(
    reopened.universe,
    2
  );

  assert.equal(ai.lineupManagement, "automatic");
  assert.equal(ai.pitchingManagement, "automatic");
  pass("Other organizations remain independent");

  human.lineupManagement = "automatic";

  assert.equal(
    getTeamLineupConfiguration(
      reopened.universe,
      1
    ).lineupManagement,
    "manual"
  );
  pass("Retrieved configuration is an isolated copy");

  const preserved =
    await persistTeamLineupConfigurations(id);

  assert.equal(preserved.changed, false);

  assert.equal(
    getTeamLineupConfiguration(
      preserved.franchise.universe!,
      1
    ).lineupManagement,
    "manual"
  );
  pass("Initialization preserves saved preferences");

  await assert.rejects(() =>
    persistTeamLineupConfigurations(
      "nonexistent-franchise"
    )
  );
  pass("Missing franchise rejected");

  console.log();
  console.log("LINEUP PERSISTENCE: 13/13 PASS");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
