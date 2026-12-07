import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  validateStartingRotation,
  updateTeamStartingRotation,
  saveFranchiseStartingRotation,
} from "../../src/lib/play-gm/updateTeamStartingRotation";

import {
  getTeamLineupConfiguration,
} from "../../src/lib/play-gm/persistTeamLineupConfigurations";

import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

const players: GMPlayer[] =
  Array.from({ length: 8 }, (_, index) => ({
    id: 100 + index,
    name: `Test Player ${index + 1}`,
    age: 28,
    position: index === 7
      ? "CF"
      : index < 5 ? "SP" : "RP",
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "active",
    onFortyMan: true,
    onActiveRoster: true,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  }));

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-04-01",
  season: 2027,
  players,
  transactions: [],
  teams: Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    name: `Test Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: index === 0
      ? players.map(player => player.id)
      : [],
    payrollMillions: 100,
    payrollKnown: true,
  })),
};

const rotation = [100, 101, 102, 103, 104];

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function rejectPlayer(
  label: string,
  modify: (player: GMPlayer) => void
) {
  const copy = structuredClone(universe);
  modify(copy.players[0]);

  assert.throws(() =>
    validateStartingRotation(copy, 1, rotation)
  );

  pass(label);
}

async function run() {
  assert.doesNotThrow(() =>
    validateStartingRotation(universe, 1, rotation)
  );
  pass("Valid five-man rotation accepted");

  assert.throws(() =>
    validateStartingRotation(
      universe, 1, rotation.slice(0, 4)
    )
  );
  pass("Incomplete rotation rejected");

  assert.throws(() =>
    validateStartingRotation(
      universe, 1, [...rotation, 105]
    )
  );
  pass("Oversized rotation rejected");

  assert.throws(() =>
    validateStartingRotation(
      universe, 1, [100, 100, 102, 103, 104]
    )
  );
  pass("Duplicate starter rejected");

  assert.throws(() =>
    validateStartingRotation(
      universe, 1, [9999, 101, 102, 103, 104]
    )
  );
  pass("Unknown pitcher rejected");

  assert.throws(() =>
    validateStartingRotation(
      universe, 1, [107, 101, 102, 103, 104]
    )
  );
  pass("Position player rejected");

  assert.doesNotThrow(() =>
    validateStartingRotation(
      universe, 1, [105, 101, 102, 103, 104]
    )
  );
  pass("Reliever eligible for starting role");

  rejectPlayer("Other organization pitcher rejected", player => {
    player.organizationId = 2;
  });

  rejectPlayer("Injured pitcher rejected", player => {
    player.rosterStatus = "injured";
  });

  rejectPlayer("DFA pitcher rejected", player => {
    player.rosterStatus = "designated-for-assignment";
  });

  rejectPlayer("Minor league pitcher rejected", player => {
    player.rosterStatus = "minor-league";
  });

  rejectPlayer("Inactive pitcher rejected", player => {
    player.onActiveRoster = false;
  });

  rejectPlayer("Non-40-man pitcher rejected", player => {
    player.onFortyMan = false;
  });

  assert.throws(() =>
    validateStartingRotation(universe, 999, rotation)
  );
  pass("Unknown organization rejected");

  const snapshot = structuredClone(universe);

  const updated = updateTeamStartingRotation(
    universe, 1, 1, rotation
  );

  const configuration =
    getTeamLineupConfiguration(updated, 1);

  assert.deepEqual(
    configuration.startingRotation,
    rotation
  );
  pass("Starting rotation saved in selected order");

  assert.equal(
    configuration.pitchingManagement,
    "manual"
  );
  pass("Manual pitching management activated");

  assert.equal(
    configuration.lineupManagement,
    "automatic"
  );
  pass("Batting management unaffected");

  assert.deepEqual(universe, snapshot);
  assert.deepEqual(updated.players, universe.players);
  assert.deepEqual(updated.teams, universe.teams);
  assert.deepEqual(updated.transactions, universe.transactions);
  pass("Original roster and financial state preserved");

  const reversed = [...rotation].reverse();

  const reordered = updateTeamStartingRotation(
    updated, 1, 1, reversed
  );

  assert.deepEqual(
    getTeamLineupConfiguration(reordered, 1)
      .startingRotation,
    reversed
  );
  pass("Rotation order can be customized");

  const withBullpen = structuredClone(updated);

  withBullpen.teamLineupConfigurations![0].bullpen = [
    { playerId: 105, role: "closer", priority: 1 },
    { playerId: 106, role: "setup", priority: 2 },
  ];

  const promoted = updateTeamStartingRotation(
    withBullpen, 1, 1,
    [105, 101, 102, 103, 104]
  );

  assert.deepEqual(
    getTeamLineupConfiguration(promoted, 1).bullpen,
    [{ playerId: 106, role: "setup", priority: 2 }]
  );
  pass("Promoted starter removed from bullpen assignments");

  assert.equal(
    getTeamLineupConfiguration(promoted, 2)
      .pitchingManagement,
    "automatic"
  );
  pass("AI pitching preferences unaffected");

  assert.throws(() =>
    updateTeamStartingRotation(
      updated, 1, 2, rotation
    )
  );
  pass("Other organization editing rejected");

  const id = "starting-rotation-test";

  await saveFranchise({
    id,
    name: "Starting Rotation Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: universe.currentDate,
    currentSeason: universe.season,
    phase: "regular-season",
    createdAt: universe.initializedAt,
    updatedAt: universe.initializedAt,
    universe,
  });

  const initial = await getFranchise(id);
  assert.ok(initial);

  await saveFranchiseStartingRotation(
    id, 1, reversed, initial.revision ?? 0
  );

  const saved = await getFranchise(id);
  assert.ok(saved?.universe);

  assert.deepEqual(
    getTeamLineupConfiguration(saved.universe, 1)
      .startingRotation,
    reversed
  );
  pass("Rotation order survives franchise reload");

  await assert.rejects(() =>
    saveFranchiseStartingRotation(
      id, 1, rotation, initial.revision ?? 0
    )
  );
  pass("Stale revision rejected");

  await assert.rejects(() =>
    saveFranchiseStartingRotation(
      id, 2, rotation, saved.revision ?? 0
    )
  );
  pass("Persistent AI rotation editing rejected");

  await assert.rejects(() =>
    saveFranchiseStartingRotation(
      id, 1, [100], saved.revision ?? 0
    )
  );
  pass("Invalid persistent rotation rejected");

  assert.deepEqual(await getFranchise(id), saved);
  pass("Rejected edits leave saved franchise unchanged");

  console.log();
  console.log(
    `STARTING ROTATION: ${passed}/27 PASS`
  );
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
