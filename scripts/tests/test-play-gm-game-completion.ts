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
  GMGameTeamInput,
} from "../../src/lib/play-gm/simulateBaseballGame";

import {
  buildPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import {
  completeSimulatedGame,
} from "../../src/lib/play-gm/completeSimulatedGame";

function pass(label: string) {
  console.log(label + ": PASS");
}

const players: GMPlayer[] = [];

function makeTeam(
  teamId: number,
  offset: number
): GMGameTeamInput {
  const profiles = Array.from(
    { length: 17 },
    (_, i) => {
      const id = offset + i + 1;

      players.push({
        id,
        name: "Player " + id,
        age: 27,
        position: i < 9 ? "OF" : "P",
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
      });

      return buildPerformanceProfile(id, null);
    }
  );

  return {
    teamId,
    lineup: profiles.slice(0, 9),
    startingPitcher: profiles[9],
    bullpen: profiles.slice(10),
  };
}

const home = makeTeam(1, 100);
const away = makeTeam(2, 200);

const teams: GMTeam[] = Array.from(
  { length: 30 },
  (_, i) => ({
    id: i + 1,
    name: "Team " + (i + 1),
    abbreviation: "T" + (i + 1),
    playerIds: players
      .filter(player => player.organizationId === i + 1)
      .map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  })
);

const game: GMScheduledGame = {
  id: "game-1",
  season: 2027,
  date: "2027-03-25",
  gameType: "regular-season",
  homeTeamId: 1,
  awayTeamId: 2,
  status: "scheduled",
  gameNumber: 1,
  scheduledInnings: 9,
  source: "simulated",
  result: null,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: game.date,
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games: [
      game,
      {
        ...game,
        id: "game-2",
        date: "2027-03-26",
      },
    ],
    lastSimulatedDate: null,
  },
};

const original = structuredClone(universe);

const completed = completeSimulatedGame(
  universe,
  "test-franchise",
  game.id,
  home,
  away
);

const simulation = completed.gameSimulation!;

assert.equal(simulation.games[0].status, "completed");
assert.ok(simulation.games[0].result);

pass("Scheduled game completed");

assert.equal(simulation.boxScores?.length, 1);
assert.equal(simulation.boxScores?.[0].gameId, game.id);

pass("Individual box score stored");

assert.equal(
  simulation.seasonStatistics?.processedGameIds.length,
  1
);

pass("Season statistics accumulated");

assert.equal(
  simulation.simulatedStandings?.processedGameIds.length,
  1
);

pass("Team standings updated");

assert.equal(
  simulation.lastSimulatedDate,
  game.date
);

pass("Last simulation date recorded");

assert.equal(
  simulation.games[1].status,
  "scheduled"
);

pass("Future games remain untouched");

assert.equal(
  completeSimulatedGame(
    completed,
    "test-franchise",
    game.id,
    home,
    away
  ),
  completed
);

pass("Duplicate game completion prevented");

assert.deepEqual(
  completeSimulatedGame(
    universe,
    "test-franchise",
    game.id,
    home,
    away
  ),
  completed
);

pass("Franchise game results reproducible");

assert.throws(() =>
  completeSimulatedGame(
    universe,
    "test-franchise",
    "game-2",
    home,
    away
  )
);

pass("Future game simulation rejected");

assert.throws(() =>
  completeSimulatedGame(
    universe,
    "test-franchise",
    game.id,
    away,
    home
  )
);

pass("Incorrect team matchup rejected");

const inactive = structuredClone(universe);

inactive.players[0].onActiveRoster = false;
inactive.players[0].rosterStatus = "40-man";

assert.throws(() =>
  completeSimulatedGame(
    inactive,
    "test-franchise",
    game.id,
    home,
    away
  )
);

pass("Inactive regular-season player rejected");

const wrongOwner = structuredClone(universe);
wrongOwner.players[0].organizationId = 2;

assert.throws(() =>
  completeSimulatedGame(
    wrongOwner,
    "test-franchise",
    game.id,
    home,
    away
  )
);

pass("Incorrect player ownership rejected");

const nextDay = completeSimulatedGame(
  {
    ...completed,
    currentDate: "2027-03-26",
  },
  "test-franchise",
  "game-2",
  home,
  away
);

assert.equal(
  nextDay.gameSimulation?.boxScores?.length,
  2
);

assert.equal(
  nextDay.gameSimulation?.seasonStatistics
    ?.processedGameIds.length,
  2
);

assert.equal(
  nextDay.gameSimulation?.simulatedStandings
    ?.processedGameIds.length,
  2
);

pass("Consecutive games accumulate correctly");

assert.deepEqual(universe, original);
assert.deepEqual(completed.players, universe.players);
assert.deepEqual(completed.teams, universe.teams);
assert.deepEqual(completed.transactions, universe.transactions);

pass("Original universe and roster finances unchanged");

console.log("ALL 14 GAME COMPLETION CHECKS PASSED");
