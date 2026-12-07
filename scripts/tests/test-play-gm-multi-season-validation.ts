
import {
  synchronizeSpringTrainingRosters,
} from "../../src/lib/play-gm/synchronizeSpringTrainingRosters";


import {
  integrateOffseasonRollover,
} from "../../src/lib/play-gm/integrateOffseasonRollover";

import {
  getOffseasonStartDate,
} from "../../src/lib/play-gm/evaluateOffseasonTransition";

import {
  validateUniverseRosters,
} from "../../src/lib/play-gm/validateUniverseRosters";


import {
  integrateFranchisePostseason,
} from "../../src/lib/play-gm/integrateFranchisePostseason";

import {
  MLB_POSTSEASON_DIVISIONS,
} from "../../src/lib/play-gm/postseasonLeagueAlignment";

import {
  calculatePostseasonStatistics,
} from "../../src/lib/play-gm/calculatePostseasonStatistics";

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


const days = 162;
const seed = "full-season-validation";

function dateAt(offset: number): string {
  const date = new Date("2027-03-25T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset + Math.floor(offset / 6));
  return date.toISOString().slice(0, 10);
}

const schedule: GMScheduledGame[] = [];

for (let day = 0; day < days; day++) {
  const rotation = Array.from(
    { length: 29 },
    (_, index) => ((index + day) % 29) + 2
  );

  const pairings = [1, ...rotation];

  for (let index = 0; index < 15; index++) {
    const first = pairings[index];
    const second = pairings[29 - index];

    schedule.push(
      makeGame(
        "continuous-" + day + "-" + index,
        day % 2 === 0 ? first : second,
        day % 2 === 0 ? second : first,
        dateAt(day)
      )
    );
  }
}

const startingUniverse: GMUniverse = {
  ...structuredClone(universe),
  gameSimulation: {
    ...structuredClone(universe.gameSimulation!),
    games: schedule,
    lastSimulatedDate: null,
  },
};

const snapshot = structuredClone(startingUniverse);

let current = startingUniverse;
let completed = 0;
let totalRuns = 0;

const startedAt = Date.now();

for (let day = 0; day < days; day++) {
  const date = dateAt(day);

  if (day > 0 && day % 6 === 0) {
    const restDate = new Date(date + "T00:00:00Z");
    restDate.setUTCDate(restDate.getUTCDate() - 1);

    const rest = runDailyGameSimulation(
      {
        ...current,
        currentDate: restDate.toISOString().slice(0, 10),
      },
      seed,
      profiles
    );

    assert.equal(rest.summary.completedGames, 0);
    assert.equal(
      rest.universe.gameSimulation!.boxScores!.length,
      completed
    );

    current = rest.universe;
  }


  const result = runDailyGameSimulation(
    {
      ...current,
      currentDate: date,
    },
    seed,
    profiles
  );

  assert.equal(
    result.summary.completedGames,
    15,
    "Incomplete simulation on " + date
  );

  current = result.universe;
  completed += result.summary.completedGames;
  totalRuns += result.summary.totalRuns;

  const state = current.gameSimulation!;

  assert.equal(state.boxScores?.length, completed);

  assert.equal(
    state.seasonStatistics?.processedGameIds.length,
    completed
  );

  assert.equal(
    state.simulatedStandings!.teams.reduce(
      (sum, team) => sum + team.wins, 0
    ),
    completed
  );

  assert.equal(
    state.simulatedStandings!.teams.reduce(
      (sum, team) => sum + team.losses, 0
    ),
    completed
  );

  assert.ok(
    state.simulatedStandings!.teams.every(
      team => team.wins + team.losses === day + 1
    )
  );

  if ((day + 1) % 27 === 0) {
    console.log(
      "Day " + (day + 1) + "/" + days +
      " | Games: " + completed +
      " | Date: " + date +
      " | PASS"
    );
  }
}

const finalState = current.gameSimulation!;

assert.equal(completed, 2430);
pass("All 2430 scheduled games completed");

assert.equal(
  finalState.games.filter(
    game => game.status === "completed"
  ).length,
  2430
);
pass("No unresolved scheduled games");

assert.equal(
  new Set(finalState.boxScores!.map(box => box.gameId)).size,
  2430
);
pass("All box score identities unique");

assert.equal(
  new Set(
    finalState.seasonStatistics!.processedGameIds
  ).size,
  2430
);
pass("No duplicate statistical processing");

assert.equal(
  finalState.simulatedStandings!.teams.reduce(
    (sum, team) => sum + team.runsScored, 0
  ),
  totalRuns
);
pass("Cumulative scoring totals reconcile");

assert.equal(
  finalState.simulatedStandings!.teams.reduce(
    (sum, team) => sum + team.runsAllowed, 0
  ),
  totalRuns
);
pass("Runs allowed reconcile with league scoring");

assert.equal(
  finalState.simulatedStandings!.teams.length,
  30
);
pass("All 30 organizations represented");

const repeated = runDailyGameSimulation(
  current,
  seed,
  profiles
);

assert.equal(repeated.summary.completedGames, 0);
assert.equal(repeated.universe, current);
pass("Completed date cannot duplicate results");

assert.deepEqual(current.players, snapshot.players);
assert.deepEqual(current.teams, snapshot.teams);
assert.deepEqual(current.transactions, snapshot.transactions);
pass("Roster ownership and financial records preserved");

assert.deepEqual(startingUniverse, snapshot);
pass("Original universe unchanged");


assert.ok(
  finalState.simulatedStandings!.teams.every(
    team => team.wins + team.losses === 162
  )
);
pass("Every MLB team completed 162 games");

const appearances = new Map<number, number>();

for (const game of finalState.games) {
  assert.equal(game.status, "completed");
  assert.ok(game.result);

  for (const teamId of [
    game.homeTeamId,
    game.awayTeamId,
  ]) {
    appearances.set(
      teamId,
      (appearances.get(teamId) ?? 0) + 1
    );
  }
}

assert.equal(appearances.size, 30);

assert.ok(
  [...appearances.values()].every(
    count => count === 162
  )
);
pass("League schedule balances across all organizations");

const batting =
  finalState.seasonStatistics!.batting["regular-season"];

const pitching =
  finalState.seasonStatistics!.pitching["regular-season"];

assert.ok(batting.length > 0);
assert.ok(pitching.length > 0);

for (const record of [...batting, ...pitching]) {
  for (const value of Object.values(record)) {
    if (typeof value === "number") {
      assert.ok(Number.isFinite(value));
      assert.ok(value >= 0);
    }
  }
}

pass("Season statistics contain valid numerical values");

console.log("Batting records:", batting.length);
console.log("Pitching records:", pitching.length);
console.log("League off-days tested: 26");
console.log("Final date:", current.currentDate);

const serialized = JSON.stringify(current);
assert.deepEqual(JSON.parse(serialized), current);
pass("Continuous simulation save serialization");

console.log("\n--- FULL REGULAR SEASON RESULTS ---");
console.log("Days simulated:", days);
console.log("Games completed:", completed);
console.log("Total runs:", totalRuns);
console.log(
  "Runs per game:",
  (totalRuns / completed).toFixed(2)
);
console.log(
  "Universe size:",
  (Buffer.byteLength(serialized) / 1024 / 1024)
    .toFixed(2) + " MB"
);
console.log(
  "Duration:",
  ((Date.now() - startedAt) / 1000).toFixed(2) +
    " seconds"
);
console.log("FULL REGULAR SEASON SIMULATION: PASS");

const mlbIds = MLB_POSTSEASON_DIVISIONS.flatMap(
  division => division.teamIds
);

assert.equal(mlbIds.length, 30);

const idMap = new Map(
  current.teams.map(
    (team, index) => [team.id, mlbIds[index]]
  )
);

function mlbId(id: number): number {
  const mapped = idMap.get(id);
  assert.ok(mapped !== undefined);
  return mapped;
}

const remapped = structuredClone(current);

for (const team of remapped.teams) {
  team.id = mlbId(team.id);
}

for (const player of remapped.players) {
  if (player.organizationId !== null) {
    player.organizationId = mlbId(
      player.organizationId
    );
  }
}

for (const game of remapped.gameSimulation!.games) {
  game.homeTeamId = mlbId(game.homeTeamId);
  game.awayTeamId = mlbId(game.awayTeamId);

  if (game.result) {
    if (game.result.winningTeamId !== null) {
      game.result.winningTeamId = mlbId(
        game.result.winningTeamId
      );
    }

    if (game.result.losingTeamId !== null) {
      game.result.losingTeamId = mlbId(
        game.result.losingTeamId
      );
    }
  }
}

function remapTeamReferences(value: unknown): void {
  if (!value || typeof value !== "object") return;

  if (Array.isArray(value)) {
    for (const item of value) {
      remapTeamReferences(item);
    }
    return;
  }

  const record = value as Record<string, unknown>;

  for (const [key, item] of Object.entries(record)) {
    if (
      typeof item === "number" &&
      [
        "teamId",
        "organizationId",
        "homeTeamId",
        "awayTeamId",
        "winningTeamId",
        "losingTeamId",
        "opponentTeamId",
      ].includes(key)
    ) {
      record[key] = mlbId(item);
    } else {
      remapTeamReferences(item);
    }
  }
}

remapTeamReferences(
  remapped.gameSimulation!.simulatedStandings
);

remapTeamReferences(
  remapped.gameSimulation!.boxScores
);

remapTeamReferences(
  remapped.gameSimulation!.seasonStatistics
);

const regularSnapshot = structuredClone(remapped);

const initializedPlayoffs =
  integrateFranchisePostseason(remapped);

assert.equal(
  initializedPlayoffs.summary.qualified,
  true
);

let playoffWorld = initializedPlayoffs.universe;

assert.equal(
  playoffWorld.postseason!.qualifiers.length,
  12
);

pass("Twelve teams qualify from simulated standings");

for (const league of ["AL", "NL"]) {
  assert.equal(
    playoffWorld.postseason!.qualifiers.filter(
      team => team.league === league
    ).length,
    6
  );
}

pass("Both leagues receive six playoff teams");

let playoffDays = 0;
let playoffGames = 0;
let resolvedSeries = 0;
let cancelledGames = 0;
let previousRound = "";

const playoffStart = Date.now();

while (
  playoffWorld.postseason!.status !== "completed"
) {
  playoffDays++;

  assert.ok(
    playoffDays <= 60,
    "Postseason failed to terminate"
  );

  const round =
    playoffWorld.postseason!.currentRound!;

  if (round !== previousRound) {
    console.log("\nStarting round:", round);
    previousRound = round;
  }

  const nextDate = playoffWorld.gameSimulation!.games
    .filter(
      game =>
        game.gameType === "postseason" &&
        game.status === "scheduled"
    )
    .map(game => game.date)
    .sort()[0];

  assert.ok(nextDate);

  assert.ok(
    nextDate >= playoffWorld.currentDate,
    "Postseason calendar moved backward"
  );

  const daily = runDailyGameSimulation(
    {
      ...playoffWorld,
      currentDate: nextDate,
    },
    seed + "-postseason",
    profiles
  );

  assert.ok(
    daily.summary.completedGames > 0,
    "No playoff games completed on " + nextDate
  );

  const integrated =
    integrateFranchisePostseason(daily.universe);

  assert.equal(
    integrated.summary.gamesProcessed,
    daily.summary.completedGames
  );

  playoffWorld = integrated.universe;

  playoffGames += integrated.summary.gamesProcessed;
  resolvedSeries += integrated.summary.seriesResolved;
  cancelledGames += integrated.summary.gamesCancelled;

  console.log(
    nextDate +
    " | Games: " +
    daily.summary.completedGames +
    " | Total playoff games: " +
    playoffGames
  );

  const repeat =
    integrateFranchisePostseason(playoffWorld);

  assert.equal(repeat.summary.gamesProcessed, 0);
  assert.equal(repeat.summary.gamesScheduled, 0);
  assert.equal(repeat.summary.seriesResolved, 0);
}

const completedPlayoffs = playoffWorld.postseason!;

assert.equal(completedPlayoffs.series.length, 11);
assert.equal(resolvedSeries, 11);

assert.ok(
  completedPlayoffs.series.every(
    series => series.status === "completed"
  )
);

pass("All eleven postseason series completed");

assert.ok(completedPlayoffs.worldSeriesChampionTeamId);
assert.ok(completedPlayoffs.worldSeriesRunnerUpTeamId);
assert.ok(completedPlayoffs.americanLeagueChampionTeamId);
assert.ok(completedPlayoffs.nationalLeagueChampionTeamId);

assert.notEqual(
  completedPlayoffs.worldSeriesChampionTeamId,
  completedPlayoffs.worldSeriesRunnerUpTeamId
);

pass("League champions and World Series finalists recorded");

assert.equal(
  completedPlayoffs.qualifiers.filter(
    team => !team.eliminated
  ).length,
  1
);

pass("World Series champion is sole surviving team");

assert.ok(playoffGames >= 32 && playoffGames <= 53);
assert.equal(playoffGames + cancelledGames, 53);

pass("Played and cancelled playoff games reconcile");

assert.equal(
  completedPlayoffs.processedGameIds.length,
  playoffGames
);

assert.equal(
  new Set(completedPlayoffs.processedGameIds).size,
  playoffGames
);

pass("No duplicate postseason game processing");

const allGames = playoffWorld.gameSimulation!.games;

assert.ok(
  allGames.every(
    game =>
      game.status === "completed" ||
      game.status === "cancelled"
  )
);

pass("No unresolved games remain");

assert.deepEqual(
  allGames.filter(
    game => game.gameType === "regular-season"
  ),
  regularSnapshot.gameSimulation!.games
);

assert.deepEqual(
  playoffWorld.gameSimulation!.simulatedStandings,
  regularSnapshot.gameSimulation!.simulatedStandings
);

pass("Regular-season results and standings preserved");

assert.deepEqual(
  playoffWorld.gameSimulation!.seasonStatistics!
    .batting["regular-season"],
  regularSnapshot.gameSimulation!.seasonStatistics!
    .batting["regular-season"]
);

assert.deepEqual(
  playoffWorld.gameSimulation!.seasonStatistics!
    .pitching["regular-season"],
  regularSnapshot.gameSimulation!.seasonStatistics!
    .pitching["regular-season"]
);

pass("Regular-season player statistics preserved");

assert.deepEqual(
  playoffWorld.teams,
  regularSnapshot.teams
);

assert.deepEqual(
  playoffWorld.players,
  regularSnapshot.players
);

pass("Roster ownership and payroll preserved");

const playoffStatistics =
  calculatePostseasonStatistics(playoffWorld);

assert.equal(playoffStatistics.length, 12);

assert.equal(
  playoffStatistics[0].teamId,
  completedPlayoffs.worldSeriesChampionTeamId
);

pass("Final postseason statistics reconcile");

assert.equal(
  integrateFranchisePostseason(playoffWorld).universe,
  playoffWorld
);

pass("Completed championship remains stable");

assert.deepEqual(
  JSON.parse(JSON.stringify(playoffWorld)),
  playoffWorld
);

pass("Completed season and postseason serialize correctly");

console.log("\n--- FULL POSTSEASON RESULTS ---");
console.log("Regular-season games: 2430");
console.log("Postseason games:", playoffGames);
console.log("Cancelled playoff games:", cancelledGames);
console.log("Completed series:", resolvedSeries);
console.log("Total games simulated:", 2430 + playoffGames);
console.log(
  "World Series champion:",
  completedPlayoffs.worldSeriesChampionTeamId
);
console.log(
  "World Series runner-up:",
  completedPlayoffs.worldSeriesRunnerUpTeamId
);
console.log(
  "Championship date:",
  completedPlayoffs.completedDate
);
console.log(
  "Postseason duration:",
  ((Date.now() - playoffStart) / 1000).toFixed(2) +
    " seconds"
);
console.log("FULL POSTSEASON SIMULATION: PASS");

const rolloverSnapshot = structuredClone(playoffWorld);

const transitionDate = getOffseasonStartDate(
  completedPlayoffs.completedDate!
);

const rolloverSeed = "full-season-rollover-validation";

const premature = integrateOffseasonRollover(
  playoffWorld,
  rolloverSeed
);

assert.equal(premature.transitioned, false);
assert.equal(premature.universe, playoffWorld);

pass("Championship day cannot trigger premature rollover");

const boundaryWorld: GMUniverse = {
  ...playoffWorld,
  currentDate: transitionDate,
};

const boundarySnapshot = structuredClone(boundaryWorld);

const rolloverStartedAt = Date.now();

const transition = integrateOffseasonRollover(
  boundaryWorld,
  rolloverSeed
);

assert.equal(transition.transitioned, true);
assert.ok(transition.rollover);

const nextWorld = transition.universe;
const rolloverResult = transition.rollover;

assert.equal(rolloverResult.previousSeason, 2027);
assert.equal(rolloverResult.nextSeason, 2028);
assert.equal(nextWorld.season, 2028);
assert.equal(nextWorld.currentDate, transitionDate);

pass("Championship season advances to 2028");

assert.equal(
  nextWorld.seasonHistory!.archives.length,
  1
);

const seasonArchive =
  nextWorld.seasonHistory!.archives[0];

assert.equal(seasonArchive.season, 2027);

assert.equal(
  seasonArchive.worldSeriesChampionTeamId,
  completedPlayoffs.worldSeriesChampionTeamId
);

assert.equal(
  seasonArchive.worldSeriesRunnerUpTeamId,
  completedPlayoffs.worldSeriesRunnerUpTeamId
);

pass("World Series results preserved in season archive");

assert.deepEqual(
  seasonArchive.standings,
  playoffWorld.gameSimulation!.simulatedStandings
);

assert.deepEqual(
  seasonArchive.seasonStatistics,
  playoffWorld.gameSimulation!.seasonStatistics
);

assert.deepEqual(
  seasonArchive.postseason,
  completedPlayoffs
);

pass("Complete standings, statistics and playoff bracket archived");

assert.equal(seasonArchive.teamRosters.length, 30);
assert.equal(seasonArchive.players.length, 780);

for (const team of playoffWorld.teams) {
  const archivedTeam = seasonArchive.teamRosters.find(
    item => item.teamId === team.id
  )!;

  assert.deepEqual(
    archivedTeam.playerIds,
    team.playerIds
  );

  assert.equal(
    archivedTeam.payrollMillions,
    team.payrollMillions
  );
}

pass("Historical roster ownership and payroll preserved");

assert.equal(
  nextWorld.lastPlayerAgingSeason,
  2028
);

const previousPlayers = new Map(
  playoffWorld.players.map(player => [
    player.id,
    player
  ])
);

let agedPlayers = 0;

for (const player of nextWorld.players) {
  const previous = previousPlayers.get(player.id);

  if (previous && previous.age !== null) {
    assert.equal(player.age, previous.age + 1);
    agedPlayers++;
  }
}

assert.ok(agedPlayers > 0);

pass("Returning players age exactly one year");

assert.equal(
  nextWorld.retirementHistory!.lastProcessedSeason,
  2028
);

pass("Annual retirement processing completed");

assert.equal(
  nextWorld.gameSimulation!.season,
  2028
);

const nextGames = nextWorld.gameSimulation!.games;

assert.equal(nextGames.length, 2880);

assert.equal(
  nextGames.filter(
    game => game.gameType === "regular-season"
  ).length,
  2430
);

assert.equal(
  nextGames.filter(
    game => game.gameType === "spring-training"
  ).length,
  450
);

assert.ok(
  nextGames.every(
    game =>
      game.season === 2028 &&
      game.status === "scheduled"
  )
);

pass("Complete 2028 schedule initialized");

assert.ok(
  nextWorld.gameSimulation!.simulatedStandings!
    .teams.every(
      team => team.wins === 0 && team.losses === 0
    )
);

pass("New-season standings reset");

assert.equal(nextWorld.postseason, undefined);
assert.equal(nextWorld.springTraining, undefined);
assert.equal(nextWorld.amateurDraft, undefined);

pass("Previous seasonal competition states cleared");

assert.ok(nextWorld.playerCareerHistory);

const completedCareerRecords =
  nextWorld.playerCareerHistory.players.filter(
    player => player.seasons.some(
      season =>
        season.season === 2027 &&
        season.completed
    )
  );

assert.ok(completedCareerRecords.length > 0);

pass("Completed player career seasons preserved");

assert.ok(
  nextWorld.awardsHistory
);

pass("Historical awards state retained");

validateUniverseRosters(
  nextWorld.teams,
  nextWorld.players
);

assert.equal(nextWorld.teams.length, 30);

pass("Post-rollover roster integrity validated");

const duplicate = integrateOffseasonRollover(
  nextWorld,
  rolloverSeed
);

assert.equal(duplicate.transitioned, false);
assert.equal(duplicate.universe, nextWorld);

pass("Duplicate rollover prevented");

assert.deepEqual(
  integrateOffseasonRollover(
    boundaryWorld,
    rolloverSeed
  ),
  transition
);

pass("Offseason rollover is deterministic");

assert.deepEqual(playoffWorld, rolloverSnapshot);
assert.deepEqual(boundaryWorld, boundarySnapshot);

pass("Original completed season remains unchanged");

const rolloverSerialized = JSON.stringify(nextWorld);

assert.equal(
  JSON.stringify(JSON.parse(rolloverSerialized)),
  rolloverSerialized
);

pass("New-season universe supports save serialization");

console.log("\n--- FULL OFFSEASON ROLLOVER RESULTS ---");
console.log("Completed season:", 2027);
console.log("Upcoming season:", nextWorld.season);
console.log("Transition date:", nextWorld.currentDate);
console.log("Players before rollover:", playoffWorld.players.length);
console.log("Players after rollover:", nextWorld.players.length);
console.log("Returning players aged:", agedPlayers);
console.log("Career records finalized:", completedCareerRecords.length);
console.log("Retirements:", rolloverResult.retirements.length);
console.log("Archived seasons:", nextWorld.seasonHistory!.archives.length);
console.log("New scheduled games:", nextGames.length);
console.log(
  "Universe size:",
  (Buffer.byteLength(rolloverSerialized) / 1024 / 1024)
    .toFixed(2) + " MB"
);
console.log(
  "Rollover duration:",
  ((Date.now() - rolloverStartedAt) / 1000)
    .toFixed(2) + " seconds"
);
console.log("FULL OFFSEASON ROLLOVER: PASS");

const firstArchiveSnapshot = structuredClone(
  nextWorld.seasonHistory!.archives[0]
);

const secondSeasonSnapshot = structuredClone(nextWorld);



let secondWorld = nextWorld;

const springGames = nextWorld.gameSimulation!.games
  .filter(game => game.gameType === "spring-training")
  .sort((a, b) => a.date.localeCompare(b.date));

const regularGames = nextWorld.gameSimulation!.games
  .filter(game => game.gameType === "regular-season")
  .sort((a, b) => a.date.localeCompare(b.date));

assert.ok(springGames.length > 0);
assert.ok(regularGames.length > 0);

const springStart = springGames[0].date;
const springEnd = regularGames[0].date;

secondWorld = {
  ...nextWorld,
  currentDate: springStart,
  springTraining: {
    season: 2028,
    startDate: springStart,
    endDate: springEnd,
    status: "active",
    camps: nextWorld.teams.map(team => ({
      teamId: team.id,
      openingDayRosterFinalized: false,
      roster: [],
    })),
  } as NonNullable<GMUniverse["springTraining"]>,
};

secondWorld = synchronizeSpringTrainingRosters(
  secondWorld
);

assert.equal(
  secondWorld.springTraining!.camps.length,
  30
);

for (const camp of secondWorld.springTraining!.camps) {
  assert.equal(camp.roster.length, 26);

  assert.ok(
    camp.roster.every(
      entry => entry.status === "in-camp"
    )
  );
}

pass("All 30 second-season Spring Training camps initialized");


const secondSeasonDates = [
  ...new Set(
    secondWorld.gameSimulation!.games
      .filter(game => game.status === "scheduled")
      .map(game => game.date)
  )
].sort();

let secondSeasonGames = 0;
let secondSpringGames = 0;

const multiSeasonStartedAt = Date.now();

for (let index = 0; index < secondSeasonDates.length; index++) {
  const date = secondSeasonDates[index];

  const expected = secondWorld.gameSimulation!.games.filter(
    game =>
      game.date === date &&
      game.status === "scheduled"
  ).length;

  const daily = runDailyGameSimulation(
    {
      ...secondWorld,
      currentDate: date,
    },
    rolloverSeed + "-2028",
    profiles
  );

  assert.equal(
    daily.summary.completedGames,
    expected,
    "Incomplete simulation on " + date
  );

  secondWorld = daily.universe;

  secondSeasonGames += daily.summary.completedGames;

  if (
    (index + 1) % 30 === 0 ||
    index + 1 === secondSeasonDates.length
  ) {
    console.log(
      "2028 | Date: " + date +
      " | Games: " + secondSeasonGames +
      " | PASS"
    );
  }
}

const secondState = secondWorld.gameSimulation!;

assert.equal(secondSeasonGames, 2880);

secondSpringGames = secondState.games.filter(
  game =>
    game.gameType === "spring-training" &&
    game.status === "completed"
).length;

assert.equal(secondSpringGames, 450);

assert.equal(
  secondState.games.filter(
    game =>
      game.gameType === "regular-season" &&
      game.status === "completed"
  ).length,
  2430
);

pass("Complete second Spring Training and regular season simulated");

assert.ok(
  secondState.simulatedStandings!.teams.every(
    team => team.wins + team.losses === 162
  )
);

pass("Second-season standings reconcile");

assert.deepEqual(
  secondWorld.seasonHistory!.archives[0],
  firstArchiveSnapshot
);

pass("First-season archive unchanged during second season");

secondWorld =
  integrateFranchisePostseason(secondWorld).universe;

assert.equal(
  secondWorld.postseason!.qualifiers.length,
  12
);

let secondPlayoffDays = 0;
let secondPlayoffGames = 0;

while (secondWorld.postseason!.status !== "completed") {
  secondPlayoffDays++;

  assert.ok(secondPlayoffDays <= 60);

  const nextDate = secondWorld.gameSimulation!.games
    .filter(
      game =>
        game.gameType === "postseason" &&
        game.status === "scheduled"
    )
    .map(game => game.date)
    .sort()[0];

  assert.ok(nextDate);

  const daily = runDailyGameSimulation(
    {
      ...secondWorld,
      currentDate: nextDate,
    },
    rolloverSeed + "-2028-postseason",
    profiles
  );

  assert.ok(daily.summary.completedGames > 0);

  secondPlayoffGames += daily.summary.completedGames;

  secondWorld =
    integrateFranchisePostseason(daily.universe).universe;
}

assert.equal(
  secondWorld.postseason!.series.length,
  11
);

assert.ok(
  secondWorld.postseason!.series.every(
    series => series.status === "completed"
  )
);

pass("Second World Series successfully completed");

const secondChampion =
  secondWorld.postseason!.worldSeriesChampionTeamId;

assert.ok(secondChampion);

const secondTransitionDate = getOffseasonStartDate(
  secondWorld.postseason!.completedDate!
);

const secondTransition = integrateOffseasonRollover(
  {
    ...secondWorld,
    currentDate: secondTransitionDate,
  },
  rolloverSeed
);

assert.equal(secondTransition.transitioned, true);

const thirdWorld = secondTransition.universe;

assert.equal(thirdWorld.season, 2029);
assert.equal(thirdWorld.lastPlayerAgingSeason, 2029);

pass("Franchise successfully advances into third season");

assert.deepEqual(
  thirdWorld.seasonHistory!.archives
    .map(archive => archive.season)
    .sort(),
  [2027, 2028]
);

pass("Two independent championship seasons archived");

assert.deepEqual(
  thirdWorld.seasonHistory!.archives.find(
    archive => archive.season === 2027
  ),
  firstArchiveSnapshot
);

pass("Original championship archive remains intact");

assert.equal(
  thirdWorld.seasonHistory!.archives.find(
    archive => archive.season === 2028
  )!.worldSeriesChampionTeamId,
  secondChampion
);

pass("Second championship archived correctly");

const multiSeasonCareerRecords =
  thirdWorld.playerCareerHistory!.players.filter(
    player =>
      [2027, 2028].every(
        year => player.seasons.some(
          season =>
            season.season === year &&
            season.completed
        )
      )
  );

assert.ok(multiSeasonCareerRecords.length > 0);

pass("Player careers retain both completed seasons");

validateUniverseRosters(
  thirdWorld.teams,
  thirdWorld.players
);

assert.equal(thirdWorld.teams.length, 30);

pass("Third-season roster integrity validated");

assert.equal(
  thirdWorld.gameSimulation!.games.length,
  2880
);

assert.ok(
  thirdWorld.gameSimulation!.games.every(
    game =>
      game.season === 2029 &&
      game.status === "scheduled"
  )
);

pass("Third-season schedule initialized correctly");

assert.deepEqual(nextWorld, secondSeasonSnapshot);

pass("Original second-season starting state unchanged");

const multiSeasonSerialized = JSON.stringify(thirdWorld);

assert.equal(
  JSON.stringify(JSON.parse(multiSeasonSerialized)),
  multiSeasonSerialized
);

pass("Multi-season franchise supports save serialization");

console.log("\n--- MULTI-SEASON VALIDATION RESULTS ---");
console.log("Completed seasons: 2027, 2028");
console.log("Upcoming season:", thirdWorld.season);
console.log("2027 regular-season and playoff games:", 2430 + playoffGames);
console.log("2028 Spring Training games:", secondSpringGames);
console.log("2028 regular-season games: 2430");
console.log("2028 playoff games:", secondPlayoffGames);
console.log(
  "Total games simulated:",
  2430 + playoffGames + secondSeasonGames + secondPlayoffGames
);
console.log("Archived seasons:", thirdWorld.seasonHistory!.archives.length);
console.log("Multi-season career records:", multiSeasonCareerRecords.length);
console.log("2027 champion:", completedPlayoffs.worldSeriesChampionTeamId);
console.log("2028 champion:", secondChampion);
console.log(
  "Universe size:",
  (Buffer.byteLength(multiSeasonSerialized) / 1024 / 1024)
    .toFixed(2) + " MB"
);
console.log(
  "Second-season duration:",
  ((Date.now() - multiSeasonStartedAt) / 1000)
    .toFixed(2) + " seconds"
);
console.log("MULTI-SEASON CONTINUITY: PASS");
