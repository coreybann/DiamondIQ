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
  updateTeamManagementModes,
  saveFranchiseManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

import {
  updateTeamBattingLineup,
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
  const customized = updateTeamBattingLineup(
    universe, 1, 1, lineup
  );

  const snapshot = structuredClone(customized);

  const automatic = updateTeamManagementModes(
    customized, 1, 1, {
      lineupManagement: "automatic",
    }
  );

  const autoConfig =
    getTeamLineupConfiguration(automatic, 1);

  assert.equal(
    autoConfig.lineupManagement,
    "automatic"
  );
  pass("Automatic lineup management enabled");

  assert.deepEqual(
    autoConfig.battingLineups,
    getTeamLineupConfiguration(customized, 1)
      .battingLineups
  );
  pass("Saved batting assignments preserved");

  const manual = updateTeamManagementModes(
    automatic, 1, 1, {
      lineupManagement: "manual",
    }
  );

  assert.equal(
    getTeamLineupConfiguration(manual, 1)
      .lineupManagement,
    "manual"
  );
  pass("Manual lineup management restored");

  assert.deepEqual(
    getTeamLineupConfiguration(manual, 1)
      .battingLineups,
    autoConfig.battingLineups
  );
  pass("Customized lineups restored without rebuilding");

  const pitching = updateTeamManagementModes(
    automatic, 1, 1, {
      pitchingManagement: "manual",
    }
  );

  const pitchingConfig =
    getTeamLineupConfiguration(pitching, 1);

  assert.equal(
    pitchingConfig.pitchingManagement,
    "manual"
  );

  assert.equal(
    pitchingConfig.lineupManagement,
    "automatic"
  );
  pass("Pitching management independently controlled");

  const both = updateTeamManagementModes(
    pitching, 1, 1, {
      lineupManagement: "manual",
      pitchingManagement: "automatic",
    }
  );

  const bothConfig =
    getTeamLineupConfiguration(both, 1);

  assert.equal(bothConfig.lineupManagement, "manual");
  assert.equal(bothConfig.pitchingManagement, "automatic");
  pass("Both management modes updated together");

  assert.equal(
    updateTeamManagementModes(both, 1, 1, {
      lineupManagement: "manual",
    }),
    both
  );
  pass("Unchanged preferences avoid universe modification");

  assert.equal(
    updateTeamManagementModes(both, 1, 1, {}),
    both
  );
  pass("Empty preference update is idempotent");

  assert.deepEqual(customized, snapshot);
  pass("Original universe unchanged");

  assert.deepEqual(both.players, universe.players);
  assert.deepEqual(both.teams, universe.teams);
  assert.deepEqual(both.transactions, universe.transactions);
  pass("Roster and financial data preserved");

  assert.deepEqual(
    getTeamLineupConfiguration(both, 2),
    getTeamLineupConfiguration(customized, 2)
  );
  pass("AI management preferences unaffected");

  assert.throws(() =>
    updateTeamManagementModes(both, 1, 2, {
      lineupManagement: "manual",
    })
  );
  pass("Other organization management rejected");

  assert.throws(() =>
    updateTeamManagementModes(both, 999, 999, {
      lineupManagement: "manual",
    })
  );
  pass("Unknown organization rejected");

  assert.throws(() =>
    updateTeamManagementModes(both, 1, 1, {
      lineupManagement: "invalid" as never,
    })
  );
  pass("Invalid lineup management mode rejected");

  assert.throws(() =>
    updateTeamManagementModes(both, 1, 1, {
      pitchingManagement: "invalid" as never,
    })
  );
  pass("Invalid pitching management mode rejected");

  const id = "management-modes-test";

  await saveFranchise({
    id,
    name: "Management Modes Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: customized.currentDate,
    currentSeason: customized.season,
    phase: "regular-season",
    createdAt: customized.initializedAt,
    updatedAt: customized.initializedAt,
    universe: customized,
  });

  const initial = await getFranchise(id);
  assert.ok(initial);

  await saveFranchiseManagementModes(
    id, 1, {
      lineupManagement: "automatic",
      pitchingManagement: "manual",
    },
    initial.revision ?? 0
  );

  const saved = await getFranchise(id);
  assert.ok(saved?.universe);

  const savedConfig =
    getTeamLineupConfiguration(saved.universe, 1);

  assert.equal(savedConfig.lineupManagement, "automatic");
  assert.equal(savedConfig.pitchingManagement, "manual");
  pass("Management modes survive franchise reload");

  assert.deepEqual(
    savedConfig.battingLineups,
    autoConfig.battingLineups
  );
  pass("Batting assignments survive mode changes and reload");

  await assert.rejects(() =>
    saveFranchiseManagementModes(
      id, 1, {
        lineupManagement: "manual",
      },
      initial.revision ?? 0
    )
  );
  pass("Stale revision rejected");

  await assert.rejects(() =>
    saveFranchiseManagementModes(
      id, 2, {
        lineupManagement: "manual",
      },
      saved.revision ?? 0
    )
  );
  pass("Persistent AI management modification rejected");

  assert.deepEqual(await getFranchise(id), saved);
  pass("Rejected changes leave saved franchise unchanged");

  await assert.rejects(() =>
    saveFranchiseManagementModes(
      "missing-franchise", 1, {}, 0
    )
  );
  pass("Missing franchise rejected");

  console.log();
  console.log(
    `MANAGEMENT MODE CONTROLS: ${passed}/21 PASS`
  );
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
