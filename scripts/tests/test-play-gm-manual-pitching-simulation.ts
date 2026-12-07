import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


import {
  buildSimulationGameTeam,
} from "../../src/lib/play-gm/buildSimulationGameTeam";

import {
  updateTeamStartingRotation,
} from "../../src/lib/play-gm/updateTeamStartingRotation";

import {
  updateTeamBullpen,
} from "../../src/lib/play-gm/updateTeamBullpen";

import {
  updateTeamManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

const pitchingGame = games.find(
  game => game.gameType === "regular-season"
)!;

assert.ok(pitchingGame);

const pitchingTeamId = pitchingGame.homeTeamId;

const baselineTeam = buildSimulationGameTeam(
  universe,
  pitchingGame,
  pitchingTeamId,
  profiles
);

const availablePitchers = universe.players.filter(
  player =>
    player.organizationId === pitchingTeamId &&
    player.rosterStatus === "active" &&
    player.onActiveRoster &&
    player.onFortyMan &&
    ["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
);

assert.ok(availablePitchers.length >= 7);

const manualRotation = availablePitchers
  .slice(0, 5)
  .map(player => player.id)
  .reverse();

const manualBullpen = availablePitchers
  .filter(player => !manualRotation.includes(player.id))
  .reverse()
  .map((player, index) => ({
    playerId: player.id,
    role: index === 0
      ? "closer" as const
      : "middle-relief" as const,
    priority: index + 1,
  }));

const manualUniverse = updateTeamBullpen(
  updateTeamStartingRotation(
    universe,
    pitchingTeamId,
    pitchingTeamId,
    manualRotation
  ),
  pitchingTeamId,
  pitchingTeamId,
  manualBullpen
);

const pitchingSnapshot = structuredClone(manualUniverse);

const manualTeam = buildSimulationGameTeam(
  manualUniverse,
  pitchingGame,
  pitchingTeamId,
  profiles
);

assert.equal(
  manualTeam.startingPitcher.playerId,
  manualRotation[0]
);
pass("Game builder respects customized starting rotation");

assert.deepEqual(
  manualTeam.bullpen.map(player => player.playerId),
  manualBullpen.map(entry => entry.playerId)
);
pass("Game builder respects customized bullpen priority");

assert.deepEqual(
  manualTeam.lineup,
  baselineTeam.lineup
);
pass("Manual pitching does not alter batting lineup");

assert.deepEqual(
  manualUniverse,
  pitchingSnapshot
);
pass("Game preparation preserves saved preferences");

const opponentId = pitchingGame.awayTeamId;

assert.deepEqual(
  buildSimulationGameTeam(
    manualUniverse,
    pitchingGame,
    opponentId,
    profiles
  ),
  buildSimulationGameTeam(
    universe,
    pitchingGame,
    opponentId,
    profiles
  )
);
pass("Opponent automatic pitching remains unchanged");

const injuredUniverse = structuredClone(manualUniverse);

injuredUniverse.players.find(
  player => player.id === manualRotation[0]
)!.rosterStatus = "injured";

const replacementTeam = buildSimulationGameTeam(
  injuredUniverse,
  pitchingGame,
  pitchingTeamId,
  profiles
);

assert.notEqual(
  replacementTeam.startingPitcher.playerId,
  manualRotation[0]
);
pass("Unavailable manual starter automatically replaced");

assert.ok(
  !replacementTeam.bullpen.some(
    player =>
      player.playerId ===
      replacementTeam.startingPitcher.playerId
  )
);
pass("Replacement starter excluded from effective bullpen");

const automaticUniverse = updateTeamManagementModes(
  manualUniverse,
  pitchingTeamId,
  pitchingTeamId,
  { pitchingManagement: "automatic" }
);

assert.deepEqual(
  buildSimulationGameTeam(
    automaticUniverse,
    pitchingGame,
    pitchingTeamId,
    profiles
  ),
  baselineTeam
);
pass("Automatic mode restores original game selection");

const simulationResult = runDailyGameSimulation(
  manualUniverse,
  "manual-pitching-integration",
  profiles
);

assert.ok(simulationResult);
pass("Daily game simulation executes with manual pitching");

assert.deepEqual(manualUniverse, pitchingSnapshot);
pass("Daily simulation preserves original universe");

console.log();
console.log("MANUAL PITCHING SIMULATION: PASS");
