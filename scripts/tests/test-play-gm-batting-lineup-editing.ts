import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMBattingLineup,
} from "../../src/lib/play-gm/teamLineupTypes";

import {
  GM_LINEUP_POSITIONS,
  validateBattingLineup,
} from "../../src/lib/play-gm/validateBattingLineup";

const players: GMPlayer[] =
  GM_LINEUP_POSITIONS.map((position, index) => ({
    id: index + 100,
    name: `Test Player ${index + 1}`,
    age: 27,
    position,
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "active",
    onFortyMan: true,
    onActiveRoster: true,
    salaryMillions: 1,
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

const lineup: GMBattingLineup = {
  opponentHand: "R",
  slots: players.map((player, index) => ({
    battingOrder: index + 1,
    playerId: player.id,
    defensivePosition: GM_LINEUP_POSITIONS[index],
  })),
};


import {
  updateTeamBattingLineup,
  saveFranchiseBattingLineup,
} from "../../src/lib/play-gm/updateTeamBattingLineup";

import {
  getTeamLineupConfiguration,
} from "../../src/lib/play-gm/persistTeamLineupConfigurations";

import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

async function run() {
  const snapshot = structuredClone(universe);

  const updated = updateTeamBattingLineup(
    universe, 1, 1, lineup
  );

  const configuration =
    getTeamLineupConfiguration(updated, 1);

  assert.deepEqual(
    configuration.battingLineups.find(
      entry => entry.opponentHand === "R"
    ),
    lineup
  );
  pass("Customized batting lineup saved");

  assert.equal(
    configuration.lineupManagement,
    "manual"
  );
  pass("Manual lineup management activated");

  assert.equal(
    configuration.pitchingManagement,
    "automatic"
  );
  pass("Pitching preferences unaffected");

  assert.deepEqual(universe, snapshot);
  pass("Original universe unchanged");

  assert.deepEqual(updated.players, universe.players);
  assert.deepEqual(updated.teams, universe.teams);
  assert.deepEqual(
    updated.transactions,
    universe.transactions
  );
  pass("Roster and financial data preserved");

  const leftLineup: GMBattingLineup = {
    opponentHand: "L",
    slots: structuredClone(lineup.slots),
  };

  leftLineup.slots[0].battingOrder = 2;
  leftLineup.slots[1].battingOrder = 1;

  const both = updateTeamBattingLineup(
    updated, 1, 1, leftLineup
  );

  const bothConfig =
    getTeamLineupConfiguration(both, 1);

  assert.deepEqual(
    bothConfig.battingLineups.find(
      entry => entry.opponentHand === "R"
    ),
    lineup
  );
  pass("Right-handed lineup preserved");

  assert.equal(
    bothConfig.battingLineups.find(
      entry => entry.opponentHand === "L"
    )!.slots[0].playerId,
    lineup.slots[1].playerId
  );
  pass("Independent left-handed batting order saved");

  const replacement = structuredClone(lineup);

  replacement.slots[0].battingOrder = 3;
  replacement.slots[2].battingOrder = 1;

  const replaced = updateTeamBattingLineup(
    both, 1, 1, replacement
  );

  const replacedConfig =
    getTeamLineupConfiguration(replaced, 1);

  assert.equal(
    replacedConfig.battingLineups.length,
    2
  );

  assert.equal(
    replacedConfig.battingLineups.find(
      entry => entry.opponentHand === "R"
    )!.slots[0].playerId,
    lineup.slots[2].playerId
  );
  pass("Existing lineup replaced without duplicates");

  assert.deepEqual(
    replacedConfig.battingLineups.find(
      entry => entry.opponentHand === "L"
    ),
    bothConfig.battingLineups.find(
      entry => entry.opponentHand === "L"
    )
  );
  pass("Opposite-handed lineup unaffected by edits");

  assert.equal(
    getTeamLineupConfiguration(replaced, 2)
      .lineupManagement,
    "automatic"
  );
  pass("AI organization preferences unaffected");

  assert.throws(() =>
    updateTeamBattingLineup(
      replaced, 1, 2, lineup
    )
  );
  pass("Other organization editing rejected");

  const invalid = structuredClone(lineup);
  invalid.slots.pop();

  assert.throws(() =>
    updateTeamBattingLineup(
      replaced, 1, 1, invalid
    )
  );
  pass("Invalid lineup editing rejected");

  const isolated = structuredClone(lineup);

  const isolatedResult = updateTeamBattingLineup(
    universe, 1, 1, isolated
  );

  isolated.slots[0].playerId = 9999;

  assert.equal(
    getTeamLineupConfiguration(isolatedResult, 1)
      .battingLineups.find(
        entry => entry.opponentHand === "R"
      )!.slots[0].playerId,
    lineup.slots[0].playerId
  );
  pass("Saved assignments isolated from caller mutations");

  const id = "batting-lineup-editing-test";

  await saveFranchise({
    id,
    name: "Batting Lineup Test",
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

  await saveFranchiseBattingLineup(
    id, 1, lineup, initial.revision ?? 0
  );

  const saved = await getFranchise(id);
  assert.ok(saved?.universe);

  assert.deepEqual(
    getTeamLineupConfiguration(saved.universe, 1)
      .battingLineups.find(
        entry => entry.opponentHand === "R"
      ),
    lineup
  );
  pass("Batting assignments survive franchise reload");

  await saveFranchiseBattingLineup(
    id, 1, leftLineup, saved.revision ?? 0
  );

  const reopened = await getFranchise(id);
  assert.ok(reopened?.universe);

  assert.ok(
    getTeamLineupConfiguration(reopened.universe, 1)
      .battingLineups.every(
        entry => entry.slots.length === 9
      )
  );
  pass("Both handedness lineups persist independently");

  await assert.rejects(() =>
    saveFranchiseBattingLineup(
      id, 1, replacement, initial.revision ?? 0
    )
  );
  pass("Stale revision rejected");

  await assert.rejects(() =>
    saveFranchiseBattingLineup(
      id, 2, lineup, reopened.revision ?? 0
    )
  );
  pass("Persistent AI organization editing rejected");

  await assert.rejects(() =>
    saveFranchiseBattingLineup(
      id, 1, invalid, reopened.revision ?? 0
    )
  );
  pass("Invalid persistent lineup rejected");

  assert.deepEqual(
    await getFranchise(id),
    reopened
  );
  pass("Rejected edits leave saved franchise unchanged");

  await assert.rejects(() =>
    saveFranchiseBattingLineup(
      "missing-franchise", 1, lineup, 0
    )
  );
  pass("Missing franchise rejected");

  console.log();
  console.log(
    `BATTING LINEUP EDITING: ${passed}/20 PASS`
  );
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
