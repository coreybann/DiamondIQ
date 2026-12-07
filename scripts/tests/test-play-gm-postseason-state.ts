import {
  initializePostseason,
  getPostseasonSeriesFormat,
  MLB_POSTSEASON_RULES,
} from "../../src/lib/play-gm/initializePostseason";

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


const snapshot = structuredClone(universe);

const initialized =
  initializePostseason(universe);

const postseason = initialized.postseason!;

assert.equal(postseason.modelVersion, 1);
assert.equal(postseason.season, universe.season);

assert.equal(
  postseason.initializedDate,
  universe.currentDate
);

pass("Persistent postseason state initialized");

assert.equal(
  postseason.status,
  "awaiting-qualification"
);

assert.equal(postseason.currentRound, null);

pass("Postseason waits for qualification");

assert.deepEqual(postseason.qualifiers, []);
assert.deepEqual(postseason.series, []);
assert.deepEqual(postseason.processedGameIds, []);

pass("No premature qualifiers or playoff series created");

assert.equal(
  MLB_POSTSEASON_RULES.qualifyingTeams,
  12
);

assert.equal(
  MLB_POSTSEASON_RULES.teamsPerLeague,
  6
);

assert.equal(
  MLB_POSTSEASON_RULES.divisionWinnersPerLeague,
  3
);

assert.equal(
  MLB_POSTSEASON_RULES.wildCardsPerLeague,
  3
);

assert.equal(
  MLB_POSTSEASON_RULES.firstRoundByesPerLeague,
  2
);

pass("Modern MLB postseason qualification format established");

assert.deepEqual(
  getPostseasonSeriesFormat("wild-card"),
  { bestOf: 3, winsRequired: 2 }
);

pass("Wild Card Series uses best-of-three format");

assert.deepEqual(
  getPostseasonSeriesFormat("division-series"),
  { bestOf: 5, winsRequired: 3 }
);

pass("Division Series uses best-of-five format");

assert.deepEqual(
  getPostseasonSeriesFormat("championship-series"),
  { bestOf: 7, winsRequired: 4 }
);

pass("Championship Series uses best-of-seven format");

assert.deepEqual(
  getPostseasonSeriesFormat("world-series"),
  { bestOf: 7, winsRequired: 4 }
);

pass("World Series uses best-of-seven format");

assert.equal(
  postseason.americanLeagueChampionTeamId,
  null
);

assert.equal(
  postseason.nationalLeagueChampionTeamId,
  null
);

assert.equal(
  postseason.worldSeriesChampionTeamId,
  null
);

assert.equal(
  postseason.worldSeriesRunnerUpTeamId,
  null
);

assert.equal(postseason.completedDate, null);

pass("Championship records begin unresolved");

assert.equal(
  initializePostseason(initialized),
  initialized
);

pass("Repeated initialization preserves existing postseason state");

assert.throws(() =>
  initializePostseason({
    ...initialized,
    season: initialized.season + 1,
  })
);

pass("Mismatched postseason seasons rejected");

assert.throws(() =>
  initializePostseason({
    ...universe,
    teams: universe.teams.slice(1),
  })
);

assert.throws(() =>
  initializePostseason({
    ...universe,
    teams: [
      ...universe.teams.slice(1),
      universe.teams[1],
    ],
  })
);

pass("Invalid MLB organization configurations rejected");

assert.throws(() =>
  initializePostseason({
    ...universe,
    currentDate: "2027-02-30",
  })
);

assert.throws(() =>
  initializePostseason({
    ...universe,
    season: 2021,
  })
);

pass("Invalid dates and unsupported seasons rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(initialized)
  ).postseason,
  postseason
);

pass("Postseason state survives save serialization");

assert.deepEqual(
  initialized.players,
  universe.players
);

assert.deepEqual(
  initialized.teams,
  universe.teams
);

assert.deepEqual(
  initialized.transactions,
  universe.transactions
);

assert.deepEqual(
  initialized.gameSimulation,
  universe.gameSimulation
);

assert.deepEqual(universe, snapshot);

pass("Existing franchise systems and original state preserved");

console.log("ALL 15 POSTSEASON FOUNDATION CHECKS PASSED");
