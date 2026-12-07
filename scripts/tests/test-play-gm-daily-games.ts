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

const original = structuredClone(universe);

const first = runDailyGameSimulation(
  universe,
  "daily-test",
  profiles
);

assert.equal(first.summary.scheduledGames, 15);
assert.equal(first.summary.completedGames, 15);
assert.equal(first.summary.regularSeasonGames, 15);

pass("All 15 daily league games completed");

const simulation = first.universe.gameSimulation!;

assert.equal(
  simulation.games.filter(
    game => game.status === "completed"
  ).length,
  15
);

assert.equal(
  simulation.games.find(
    game => game.id === "next-day"
  )?.status,
  "scheduled"
);

pass("Future scheduled games remain untouched");

assert.equal(simulation.boxScores?.length, 15);

pass("All daily box scores stored");

assert.equal(
  simulation.seasonStatistics?.processedGameIds.length,
  15
);

assert.equal(
  simulation.seasonStatistics?.batting["regular-season"].length,
  270
);

pass("League-wide player statistics accumulated");

const standings = simulation.simulatedStandings!;

assert.equal(standings.teams.length, 30);

assert.ok(standings.teams.every(
  team => team.wins + team.losses === 1
));

assert.equal(
  standings.teams.reduce(
    (sum, team) => sum + team.wins, 0
  ),
  15
);

assert.equal(
  standings.teams.reduce(
    (sum, team) => sum + team.losses, 0
  ),
  15
);

pass("All 30 team standings updated");

assert.equal(
  first.summary.totalRuns,
  standings.teams.reduce(
    (sum, team) => sum + team.runsScored, 0
  )
);

pass("Daily scoring totals reconcile");

const repeated = runDailyGameSimulation(
  first.universe,
  "daily-test",
  profiles
);

assert.equal(repeated.summary.completedGames, 0);
assert.equal(repeated.universe, first.universe);

pass("Repeated daily simulation does not duplicate games");

assert.deepEqual(
  runDailyGameSimulation(
    universe,
    "daily-test",
    profiles
  ),
  first
);

pass("Daily league simulation reproducible");

const second = runDailyGameSimulation(
  {
    ...first.universe,
    currentDate: "2027-03-26",
  },
  "daily-test",
  profiles
);

assert.equal(second.summary.completedGames, 1);
assert.equal(
  second.universe.gameSimulation?.boxScores?.length,
  16
);

pass("Consecutive simulation dates supported");

const offDay = runDailyGameSimulation(
  {
    ...second.universe,
    currentDate: "2027-03-27",
  },
  "daily-test",
  profiles
);

assert.equal(offDay.summary.completedGames, 0);

pass("League off-days supported");

const doubleheader = structuredClone(universe);

doubleheader.gameSimulation!.games.push(
  makeGame(
    "doubleheader-game-2",
    1,
    2,
    "2027-03-25",
    2
  )
);

const doubleResult = runDailyGameSimulation(
  doubleheader,
  "doubleheader-test",
  profiles
);

assert.equal(doubleResult.summary.completedGames, 16);

const doubleBoxes =
  doubleResult.universe.gameSimulation!.boxScores!;

const gameOne = doubleBoxes.find(
  box => box.gameId === "opening-day-0"
)!;

const gameTwo = doubleBoxes.find(
  box => box.gameId === "doubleheader-game-2"
)!;

assert.notEqual(
  gameOne.home.pitching[0].playerId,
  gameTwo.home.pitching[0].playerId
);

pass("Doubleheaders advance starting pitching rotation");

assert.throws(() =>
  runDailyGameSimulation(
    {
      ...universe,
      currentDate: "2027-03-26",
    },
    "daily-test",
    profiles
  )
);

pass("Skipping unresolved scheduled games prevented");

const incomplete = structuredClone(universe);

for (const player of incomplete.players) {
  if (
    player.organizationId === 29 &&
    player.position === "C"
  ) {
    player.onActiveRoster = false;
    player.rosterStatus = "40-man";
  }
}

const emergencyBefore = structuredClone(incomplete);

const emergencyResult = runDailyGameSimulation(
  incomplete,
  "daily-test",
  profiles
);

assert.equal(emergencyResult.summary.completedGames, 15);
assert.deepEqual(incomplete, emergencyBefore);

pass("Emergency defensive replacements allow daily league simulation");

for (const player of incomplete.players) {
  if (
    player.organizationId === 29 &&
    !["P", "SP", "RP", "CP"].includes(player.position)
  ) {
    player.onActiveRoster = false;
    player.rosterStatus = "40-man";
  }
}

const incompleteBefore = structuredClone(incomplete);

assert.throws(() =>
  runDailyGameSimulation(
    incomplete,
    "daily-test",
    profiles
  )
);

assert.deepEqual(incomplete, incompleteBefore);

pass("Invalid roster blocks daily simulation without partial changes");

assert.deepEqual(universe, original);
assert.deepEqual(first.universe.players, universe.players);
assert.deepEqual(first.universe.teams, universe.teams);
assert.deepEqual(
  first.universe.transactions,
  universe.transactions
);

pass("Original universe and roster finances unchanged");

console.log("Opening Day games:", first.summary.completedGames);
console.log("Opening Day runs:", first.summary.totalRuns);
console.log("ALL 15 DAILY GAME SIMULATION CHECKS PASSED");
