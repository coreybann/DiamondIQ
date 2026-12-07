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


import type {
  GMBullpenAssignment,
} from "../../src/lib/play-gm/teamLineupTypes";

import {
  validateBullpenAssignments,
  updateTeamBullpen,
  saveFranchiseBullpen,
} from "../../src/lib/play-gm/updateTeamBullpen";

const configured = updateTeamStartingRotation(
  universe, 1, 1, rotation
);

const assignments: GMBullpenAssignment[] = [
  { playerId: 105, role: "closer", priority: 1 },
  { playerId: 106, role: "setup", priority: 2 },
];

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function reject(
  label: string,
  modify: (copy: GMBullpenAssignment[]) => void
) {
  const copy = structuredClone(assignments);
  modify(copy);

  assert.throws(() =>
    validateBullpenAssignments(configured, 1, copy)
  );

  pass(label);
}

function rejectPlayer(
  label: string,
  modify: (player: GMPlayer) => void
) {
  const copy = structuredClone(configured);
  modify(copy.players.find(player => player.id === 105)!);

  assert.throws(() =>
    validateBullpenAssignments(copy, 1, assignments)
  );

  pass(label);
}

async function run() {
  assert.doesNotThrow(() =>
    validateBullpenAssignments(configured, 1, assignments)
  );
  pass("Valid bullpen assignments accepted");

  assert.doesNotThrow(() =>
    validateBullpenAssignments(configured, 1, [])
  );
  pass("Empty bullpen preferences permitted");

  reject("Duplicate pitcher rejected", copy => {
    copy[1].playerId = 105;
  });

  reject("Duplicate priority rejected", copy => {
    copy[1].priority = 1;
  });

  reject("Invalid priority rejected", copy => {
    copy[0].priority = 0;
  });

  reject("Fractional priority rejected", copy => {
    copy[0].priority = 1.5;
  });

  reject("Invalid bullpen role rejected", copy => {
    copy[0].role = "invalid" as never;
  });

  reject("Multiple designated closers rejected", copy => {
    copy[1].role = "closer";
  });

  reject("Starting rotation overlap rejected", copy => {
    copy[0].playerId = 100;
  });

  reject("Unknown pitcher rejected", copy => {
    copy[0].playerId = 9999;
  });

  reject("Position player rejected", copy => {
    copy[0].playerId = 107;
  });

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

  const snapshot = structuredClone(configured);

  const updated = updateTeamBullpen(
    configured, 1, 1, [...assignments].reverse()
  );

  const configuration =
    getTeamLineupConfiguration(updated, 1);

  assert.deepEqual(configuration.bullpen, assignments);
  pass("Bullpen assignments saved in priority order");

  assert.deepEqual(
    configuration.startingRotation,
    rotation
  );
  pass("Starting rotation preserved");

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

  assert.deepEqual(configured, snapshot);
  assert.deepEqual(updated.teams, configured.teams);
  assert.deepEqual(updated.players, configured.players);
  assert.deepEqual(
    updated.transactions,
    configured.transactions
  );
  pass("Original roster and financial state preserved");

  const changed: GMBullpenAssignment[] = [
    { playerId: 106, role: "closer", priority: 1 },
    { playerId: 105, role: "long-relief", priority: 2 },
  ];

  const reassigned = updateTeamBullpen(
    updated, 1, 1, changed
  );

  assert.deepEqual(
    getTeamLineupConfiguration(reassigned, 1).bullpen,
    changed
  );
  pass("Bullpen roles can be reassigned");

  const cleared = updateTeamBullpen(
    reassigned, 1, 1, []
  );

  assert.deepEqual(
    getTeamLineupConfiguration(cleared, 1).bullpen,
    []
  );
  pass("Bullpen preferences can be cleared");

  assert.deepEqual(
    getTeamLineupConfiguration(updated, 2),
    getTeamLineupConfiguration(configured, 2)
  );
  pass("AI organization preferences unaffected");

  assert.throws(() =>
    updateTeamBullpen(updated, 1, 2, assignments)
  );
  pass("Other organization editing rejected");

  const id = "bullpen-assignments-test";

  await saveFranchise({
    id,
    name: "Bullpen Assignments Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: configured.currentDate,
    currentSeason: configured.season,
    phase: "regular-season",
    createdAt: configured.initializedAt,
    updatedAt: configured.initializedAt,
    universe: configured,
  });

  const initial = await getFranchise(id);
  assert.ok(initial);

  await saveFranchiseBullpen(
    id, 1, changed, initial.revision ?? 0
  );

  const saved = await getFranchise(id);
  assert.ok(saved?.universe);

  assert.deepEqual(
    getTeamLineupConfiguration(saved.universe, 1).bullpen,
    changed
  );
  pass("Bullpen roles survive franchise reload");

  await assert.rejects(() =>
    saveFranchiseBullpen(
      id, 1, assignments, initial.revision ?? 0
    )
  );
  pass("Stale revision rejected");

  await assert.rejects(() =>
    saveFranchiseBullpen(
      id, 2, assignments, saved.revision ?? 0
    )
  );
  pass("Persistent AI bullpen editing rejected");

  await assert.rejects(() =>
    saveFranchiseBullpen(
      id, 1,
      [{ playerId: 100, role: "closer", priority: 1 }],
      saved.revision ?? 0
    )
  );
  pass("Invalid persistent bullpen rejected");

  assert.deepEqual(await getFranchise(id), saved);
  pass("Rejected edits leave saved franchise unchanged");

  console.log();
  console.log(
    `BULLPEN ASSIGNMENTS: ${passed}/31 PASS`
  );
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
