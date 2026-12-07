import {
  getArchivedSeasons,
  getArchivedSeason,
  getLatestArchivedSeason,
  getChampionshipHistory,
  getHistoricalTeamSeasons,
  getHistoricalTeamSummary,
  getArchivedTeamRoster,
} from "../../src/lib/play-gm/getFranchiseSeasonHistory";

import {
  archiveCompletedSeason,
} from "../../src/lib/play-gm/archiveCompletedSeason";

import {
  completePostseason,
} from "../../src/lib/play-gm/completePostseason";

import {
  initializeWorldSeries,
  selectWorldSeriesHomeField,
} from "../../src/lib/play-gm/initializeWorldSeries";

import {
  advancePostseasonRound,
} from "../../src/lib/play-gm/advancePostseasonRound";

import {
  resolvePostseasonSeries,
  processAndResolvePostseasonGame,
} from "../../src/lib/play-gm/resolvePostseasonSeries";

import {
  processPostseasonGameResult,
} from "../../src/lib/play-gm/processPostseasonGameResult";

import {
  POSTSEASON_ROUND_ORDER,
  getNextPostseasonRound,
  addPostseasonCalendarDays,
  getPostseasonRoundStartDate,
  coordinatePostseasonCalendar,
} from "../../src/lib/play-gm/postseasonCalendar";

import {
  buildPostseasonSeriesSchedule,
  schedulePostseasonRound,
  getPostseasonHomeFieldPattern,
  getPostseasonGameDayOffsets,
} from "../../src/lib/play-gm/schedulePostseasonSeries";

import {
  buildWildCardSeries,
  initializePostseasonBracket,
  getWildCardBracketPath,
  getWildCardDivisionSeriesOpponent,
} from "../../src/lib/play-gm/initializePostseasonBracket";

import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  MLB_POSTSEASON_DIVISIONS,
} from "../../src/lib/play-gm/postseasonLeagueAlignment";

import {
  seedPostseasonTeams,
  getPostseasonFirstRoundByes,
  initializePostseasonQualification,
} from "../../src/lib/play-gm/initializePostseasonQualification";

function pass(label: string) {
  console.log(label + ": PASS");
}

const records = MLB_POSTSEASON_DIVISIONS.flatMap(
  (division, divisionIndex) =>
    division.teamIds.map((teamId, index) => {
      const wins =
        [101, 90, 81, 72, 61][index] +
        (divisionIndex % 2 === 0 ? 1 : -1);

      return {
        teamId,
        wins,
        losses: 162 - wins,
        runsScored: 850 - index * 50,
        runsAllowed: 650 + index * 25,
      };
    })
);

const qualifiers = seedPostseasonTeams(records);

assert.equal(qualifiers.length, 12);

pass("Twelve postseason seeds generated");

for (const league of ["AL", "NL"] as const) {
  const teams = qualifiers.filter(
    team => team.league === league
  );

  assert.deepEqual(
    teams.map(team => team.seed),
    [1, 2, 3, 4, 5, 6]
  );
}

pass("Each league receives unique seeds one through six");

assert.ok(
  qualifiers
    .filter(team => team.seed <= 3)
    .every(
      team => team.qualification === "division-winner"
    )
);

pass("Division winners occupy the top three seeds");

assert.ok(
  qualifiers
    .filter(team => team.seed >= 4)
    .every(
      team => team.qualification === "wild-card"
    )
);

pass("Wild Card teams occupy seeds four through six");

for (const league of ["AL", "NL"] as const) {
  const teams = qualifiers.filter(
    team => team.league === league
  );

  for (const group of [
    teams.slice(0, 3),
    teams.slice(3, 6),
  ]) {
    assert.ok(
      group.every(
        (team, index) =>
          index === 0 ||
          group[index - 1].regularSeasonWins >=
            team.regularSeasonWins
      )
    );
  }
}

pass("Division winners and Wild Cards ranked independently");

const altered = records.map(record => ({
  ...record,
}));

const firstDivision = MLB_POSTSEASON_DIVISIONS[0];

const secondDivision = MLB_POSTSEASON_DIVISIONS[1];

const strongWildCard = altered.find(
  team => team.teamId === firstDivision.teamIds[1]
)!;

const weakDivisionWinner = altered.find(
  team => team.teamId === secondDivision.teamIds[0]
)!;

strongWildCard.wins += 8;
strongWildCard.losses -= 8;

weakDivisionWinner.wins -= 8;
weakDivisionWinner.losses += 8;

const alteredSeeds =
  seedPostseasonTeams(altered);

const wildCard = alteredSeeds.find(
  team => team.teamId === strongWildCard.teamId
)!;

const divisionWinner = alteredSeeds.find(
  team => team.teamId === weakDivisionWinner.teamId
)!;

assert.ok(
  wildCard.regularSeasonWins >
    divisionWinner.regularSeasonWins
);

assert.equal(wildCard.seed, 4);
assert.ok(divisionWinner.seed <= 3);

pass("Stronger Wild Card records cannot displace division winners");

for (const league of ["AL", "NL"] as const) {
  const byes = getPostseasonFirstRoundByes(
    qualifiers,
    league
  );

  assert.deepEqual(
    byes.map(team => team.seed),
    [1, 2]
  );
}

pass("Top two division winners in each league receive first-round byes");

assert.equal(
  qualifiers.filter(team => team.seed >= 3).length,
  8
);

pass("Eight teams remain eligible for Wild Card Series");

assert.ok(
  qualifiers.every(
    team =>
      team.eliminated === false &&
      team.eliminatedRound === null
  )
);

pass("All qualified organizations begin postseason undefeated and active");

assert.deepEqual(
  seedPostseasonTeams([...records].reverse()),
  qualifiers
);

pass("Postseason seeding is deterministic");

assert.throws(() =>
  getPostseasonFirstRoundByes(
    qualifiers.filter(
      team => !(team.league === "AL" && team.seed === 1)
    ),
    "AL"
  )
);

pass("Incomplete postseason seeding rejected");

// Build a complete synthetic schedule for persistence tests.
// Each of 15 round-robin matchups is repeated six times,
// except the unused bye pairing in each rotation.

const teamIds = records.map(team => team.teamId);

const rotation = [...teamIds];

const games: NonNullable<
  GMUniverse["gameSimulation"]
>["games"] = [];

for (let round = 0; round < 29; round++) {
  const repetitions = round < 17 ? 6 : 5;

  for (let repeat = 0; repeat < repetitions; repeat++) {
    for (let index = 0; index < 15; index++) {
      const homeTeamId = rotation[index];
      const awayTeamId = rotation[29 - index];

      games.push({
        id: `fixture-${games.length + 1}`,
        season: 2027,
        date: "2027-09-26",
        gameType: "regular-season" as const,
        homeTeamId,
        awayTeamId,
        status: "completed" as const,
        gameNumber: 1,
        scheduledInnings: 9,
        source: "simulated" as const,
        result: {
          homeRuns: 5,
          awayRuns: 3,
          innings: 9,
          winningTeamId: homeTeamId,
          losingTeamId: awayTeamId,
          completedDate: "2027-09-26",
        },
      });
    }
  }

  rotation.splice(
    1,
    0,
    rotation.pop()!
  );
}

assert.equal(games.length, 2430);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05",
  currentDate: "2027-09-26",
  season: 2027,
  players: [],
  transactions: [],
  teams: teamIds.map(id => ({
    id,
    name: `Team ${id}`,
    abbreviation: String(id),
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: false,
  })),
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: "2027-09-26",
    simulatedStandings: {
      season: 2027,
      processedGameIds: games.map(game => game.id),
      teams: records.map(record => ({
        ...record,
        homeWins: Math.floor(record.wins / 2),
        homeLosses: Math.floor(record.losses / 2),
        awayWins: Math.ceil(record.wins / 2),
        awayLosses: Math.ceil(record.losses / 2),
        streak: 0,
        lastTen: [],
      })),
    },
  },
};





const qualified =
  initializePostseasonQualification(universe);

const bracket =
  initializePostseasonBracket(qualified);

const scheduled =
  coordinatePostseasonCalendar(bracket);

const snapshot = structuredClone(scheduled);

const opening = scheduled.postseason!.series[0];

type Game = NonNullable<
  GMUniverse["gameSimulation"]
>["games"][number];

function completeGame(
  current: GMUniverse,
  gameId: string,
  homeWins: boolean
): GMUniverse {
  const game = current.gameSimulation!.games.find(
    item => item.id === gameId
  )!;

  const completed: Game = {
    ...game,
    status: "completed",
    result: {
      homeRuns: homeWins ? 5 : 2,
      awayRuns: homeWins ? 2 : 5,
      innings: 9,
      winningTeamId: homeWins
        ? game.homeTeamId
        : game.awayTeamId,
      losingTeamId: homeWins
        ? game.awayTeamId
        : game.homeTeamId,
      completedDate: game.date,
    },
  };

  return {
    ...current,
    currentDate: game.date,
    gameSimulation: {
      ...current.gameSimulation!,
      games: current.gameSimulation!.games.map(
        item => item.id === gameId
          ? completed
          : item
      ),
    },
  };
}



const originalSnapshot = structuredClone(scheduled);

assert.equal(
  advancePostseasonRound(scheduled),
  scheduled
);

pass("Incomplete Wild Card round cannot advance");

let current = scheduled;

// Play the Wild Card round with every lower seed winning.

for (let gameIndex = 0; gameIndex < 2; gameIndex++) {
  for (const item of scheduled.postseason!.series) {
    const gameId = item.gameIds[gameIndex];

    current = processAndResolvePostseasonGame(
      completeGame(current, gameId, false),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => team.eliminated
  ).length,
  4
);

pass("All four Wild Card losing teams eliminated");

const wildCardComplete = current;

const divisionReady =
  advancePostseasonRound(wildCardComplete);

assert.equal(
  divisionReady.postseason!.currentRound,
  "division-series"
);

const divisionSeries =
  divisionReady.postseason!.series.filter(
    item => item.round === "division-series"
  );

assert.equal(divisionSeries.length, 4);

pass("Four Division Series generated automatically");

for (const item of divisionSeries) {
  const higher = qualifiers.find(
    team => team.teamId === item.higherSeedTeamId
  )!;

  const lower = qualifiers.find(
    team => team.teamId === item.lowerSeedTeamId
  )!;

  assert.ok(
    (higher.seed === 1 && lower.seed === 5) ||
    (higher.seed === 2 && lower.seed === 6)
  );
}

pass("Wild Card upsets preserve fixed bracket without reseeding");

assert.ok(
  divisionSeries.every(
    item =>
      item.bestOf === 5 &&
      item.winsRequired === 3 &&
      item.homeFieldTeamId === item.higherSeedTeamId
  )
);

pass("Division Series format and home-field advantage established");

assert.ok(
  divisionSeries.every(
    item =>
      item.gameIds.length === 0 &&
      item.higherSeedWins === 0 &&
      item.lowerSeedWins === 0 &&
      item.status === "scheduled"
  )
);

pass("New Division Series begin without premature results");

assert.deepEqual(
  divisionReady.postseason!.series.filter(
    item => item.round === "wild-card"
  ),
  wildCardComplete.postseason!.series
);

pass("Completed Wild Card results preserved");

assert.equal(
  advancePostseasonRound(divisionReady),
  divisionReady
);

pass("Repeated advancement cannot duplicate Division Series");

const divisionScheduled =
  coordinatePostseasonCalendar(divisionReady);

current = divisionScheduled;

const activeDivisionSeries =
  current.postseason!.series.filter(
    item => item.round === "division-series"
  );

// Simulate lower-seed sweeps in all Division Series.

for (let gameIndex = 0; gameIndex < 3; gameIndex++) {
  for (const item of activeDivisionSeries) {
    const gameId = item.gameIds[gameIndex];

    const game = current.gameSimulation!.games.find(
      entry => entry.id === gameId
    )!;

    current = processAndResolvePostseasonGame(
      completeGame(
        current,
        gameId,
        game.homeTeamId === item.lowerSeedTeamId
      ),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => !team.eliminated
  ).length,
  4
);

pass("Four teams survive completed Division Series");

const championshipReady =
  advancePostseasonRound(current);

assert.equal(
  championshipReady.postseason!.currentRound,
  "championship-series"
);

const championshipSeries =
  championshipReady.postseason!.series.filter(
    item => item.round === "championship-series"
  );

assert.equal(championshipSeries.length, 2);

pass("ALCS and NLCS generated automatically");

for (const item of championshipSeries) {
  const higher = qualifiers.find(
    team => team.teamId === item.higherSeedTeamId
  )!;

  const lower = qualifiers.find(
    team => team.teamId === item.lowerSeedTeamId
  )!;

  assert.equal(higher.league, item.league);
  assert.equal(lower.league, item.league);
  assert.equal(higher.seed, 5);
  assert.equal(lower.seed, 6);
}

pass("Championship Series contains surviving teams from each league");

assert.ok(
  championshipSeries.every(
    item =>
      item.bestOf === 7 &&
      item.winsRequired === 4 &&
      item.homeFieldTeamId === item.higherSeedTeamId
  )
);

pass("Championship Series uses best-of-seven format and higher-seed home field");

const championshipScheduled =
  coordinatePostseasonCalendar(
    championshipReady
  );

assert.equal(
  championshipScheduled.gameSimulation!.games.length -
    championshipReady.gameSimulation!.games.length,
  14
);

pass("Championship Series integrates with postseason calendar");

assert.equal(
  advancePostseasonRound(championshipScheduled),
  championshipScheduled
);

pass("Championship Series advancement remains reserved for next stage");


const championshipSnapshot =
  structuredClone(championshipScheduled);

assert.equal(
  initializeWorldSeries(championshipScheduled),
  championshipScheduled
);

pass("Incomplete league championships cannot advance");

current = championshipScheduled;

const activeChampionshipSeries =
  current.postseason!.series.filter(
    item => item.round === "championship-series"
  );

for (let gameIndex = 0; gameIndex < 4; gameIndex++) {
  for (const item of activeChampionshipSeries) {
    const gameId = item.gameIds[gameIndex];

    const game = current.gameSimulation!.games.find(
      entry => entry.id === gameId
    )!;

    current = processAndResolvePostseasonGame(
      completeGame(
        current,
        gameId,
        game.homeTeamId === item.higherSeedTeamId
      ),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => !team.eliminated
  ).length,
  2
);

pass("Only two league champions survive championship rounds");

const championshipComplete = current;

const worldReady =
  initializeWorldSeries(championshipComplete);

const postseason = worldReady.postseason!;

const alChampion = postseason.qualifiers.find(
  team =>
    team.teamId ===
      postseason.americanLeagueChampionTeamId
)!;

const nlChampion = postseason.qualifiers.find(
  team =>
    team.teamId ===
      postseason.nationalLeagueChampionTeamId
)!;

assert.equal(alChampion.league, "AL");
assert.equal(nlChampion.league, "NL");

pass("American League and National League champions recorded");

assert.equal(alChampion.eliminated, false);
assert.equal(nlChampion.eliminated, false);

pass("Both league champions remain eligible for World Series");

assert.equal(
  postseason.currentRound,
  "world-series"
);

const worldMatchups = postseason.series.filter(
  item => item.round === "world-series"
);

assert.equal(worldMatchups.length, 1);

const worldSeries = worldMatchups[0];

pass("Exactly one World Series matchup generated");

assert.deepEqual(
  [
    worldSeries.higherSeedTeamId,
    worldSeries.lowerSeedTeamId,
  ].sort((a, b) => a - b),
  [
    alChampion.teamId,
    nlChampion.teamId,
  ].sort((a, b) => a - b)
);

assert.equal(worldSeries.league, null);

pass("World Series features both league champions");

assert.equal(worldSeries.bestOf, 7);
assert.equal(worldSeries.winsRequired, 4);

pass("World Series uses best-of-seven format");

assert.equal(
  worldSeries.homeFieldTeamId,
  selectWorldSeriesHomeField(
    alChampion,
    nlChampion
  )
);

pass("World Series home field assigned using regular-season record");

const stronger = {
  ...alChampion,
  seed: 6,
  regularSeasonWins: 100,
  regularSeasonLosses: 62,
};

const weaker = {
  ...nlChampion,
  seed: 1,
  regularSeasonWins: 95,
  regularSeasonLosses: 67,
};

assert.equal(
  selectWorldSeriesHomeField(stronger, weaker),
  stronger.teamId
);

pass("Better regular-season record overrides postseason seed");

const tied = {
  ...weaker,
  regularSeasonWins: 100,
  regularSeasonLosses: 62,
};

assert.equal(
  selectWorldSeriesHomeField(stronger, tied),
  selectWorldSeriesHomeField(tied, stronger)
);

pass("Tied regular-season records use deterministic provisional fallback");

assert.equal(worldSeries.higherSeedWins, 0);
assert.equal(worldSeries.lowerSeedWins, 0);
assert.equal(worldSeries.winnerTeamId, null);
assert.equal(worldSeries.loserTeamId, null);

assert.equal(
  postseason.worldSeriesChampionTeamId,
  null
);

pass("World championship remains unresolved before games are played");

const worldScheduled =
  coordinatePostseasonCalendar(worldReady);


const worldSnapshot =
  structuredClone(worldScheduled);

assert.equal(
  completePostseason(worldScheduled),
  worldScheduled
);

pass("Unfinished World Series cannot complete postseason");

const activeFinal =
  worldScheduled.postseason!.series.find(
    item => item.round === "world-series"
  )!;

current = worldScheduled;

// Simulate a four-game sweep by the visiting
// league champion, regardless of ballpark.

const expectedChampion =
  activeFinal.lowerSeedTeamId;

const expectedRunnerUp =
  activeFinal.higherSeedTeamId;

for (let gameIndex = 0; gameIndex < 4; gameIndex++) {
  const gameId = activeFinal.gameIds[gameIndex];

  const game = current.gameSimulation!.games.find(
    item => item.id === gameId
  )!;

  current = processAndResolvePostseasonGame(
    completeGame(
      current,
      gameId,
      game.homeTeamId === expectedChampion
    ),
    gameId
  ).universe;

  if (gameIndex < 3) {
    assert.equal(
      completePostseason(current),
      current
    );
  }
}

pass("World championship requires four series wins");

const clinchedWorldSeries = current;

const completed =
  completePostseason(clinchedWorldSeries);

const finalState = completed.postseason!;

assert.equal(
  finalState.worldSeriesChampionTeamId,
  expectedChampion
);

pass("World Series champion recorded correctly");

assert.equal(
  finalState.worldSeriesRunnerUpTeamId,
  expectedRunnerUp
);

pass("World Series runner-up recorded correctly");

assert.equal(finalState.status, "completed");
assert.equal(finalState.currentRound, null);

pass("Postseason transitions to completed state");

assert.equal(
  finalState.completedDate,
  current.currentDate
);

pass("Championship completion date recorded");

assert.equal(
  finalState.americanLeagueChampionTeamId,
  worldScheduled.postseason!
    .americanLeagueChampionTeamId
);

assert.equal(
  finalState.nationalLeagueChampionTeamId,
  worldScheduled.postseason!
    .nationalLeagueChampionTeamId
);

pass("Both league championship records preserved");

assert.equal(finalState.series.length, 11);

assert.ok(
  finalState.series.every(
    item => item.status === "completed"
  )
);

pass("All eleven postseason series finalized");

assert.equal(
  finalState.qualifiers.filter(
    team => team.eliminated
  ).length,
  11
);

assert.deepEqual(
  finalState.qualifiers
    .filter(team => !team.eliminated)
    .map(team => team.teamId),
  [expectedChampion]
);

pass("World champion is sole surviving postseason team");

const finalGames =
  completed.gameSimulation!.games.filter(
    game => activeFinal.gameIds.includes(game.id)
  );

assert.equal(
  finalGames.filter(
    game => game.status === "completed"
  ).length,
  4
);

assert.equal(
  finalGames.filter(
    game => game.status === "cancelled"
  ).length,
  3
);

pass("World Series sweep cancels all unnecessary games");

const allPlayoffGames =
  completed.gameSimulation!.games.filter(
    game => game.gameType === "postseason"
  );

assert.ok(
  allPlayoffGames.every(
    game =>
      game.status === "completed" ||
      game.status === "cancelled"
  )
);

pass("No unresolved postseason games remain");

assert.equal(
  finalState.processedGameIds.length,
  allPlayoffGames.filter(
    game => game.status === "completed"
  ).length
);

pass("Postseason processing history matches played games");

assert.equal(
  completePostseason(completed),
  completed
);

pass("Repeated postseason completion is idempotent");


const archiveSnapshot =
  structuredClone(completed);

assert.throws(() =>
  archiveCompletedSeason(universe)
);

pass("Unfinished seasons cannot be archived");

assert.throws(() =>
  archiveCompletedSeason(worldScheduled)
);

pass("Unfinished World Series prevents season archiving");

const archived =
  archiveCompletedSeason(completed);

assert.equal(
  archived.seasonHistory!.archives.length,
  1
);

pass("Completed season successfully archived");

const archive =
  archived.seasonHistory!.archives[0];

assert.equal(
  archive.season,
  completed.season
);

assert.equal(archive.modelVersion, 1);

pass("Archived season and model version recorded");

assert.equal(
  archive.archivedDate,
  completed.currentDate
);

assert.equal(
  archive.postseasonCompletedDate,
  finalState.completedDate
);

pass("Archive and championship completion dates preserved");

assert.equal(
  archive.worldSeriesChampionTeamId,
  expectedChampion
);

assert.equal(
  archive.worldSeriesRunnerUpTeamId,
  expectedRunnerUp
);

pass("World Series champion and runner-up archived");

assert.equal(
  archive.americanLeagueChampionTeamId,
  finalState.americanLeagueChampionTeamId
);

assert.equal(
  archive.nationalLeagueChampionTeamId,
  finalState.nationalLeagueChampionTeamId
);

pass("Both league championships archived");

assert.deepEqual(
  archive.standings,
  completed.gameSimulation!.simulatedStandings
);

assert.equal(archive.standings.teams.length, 30);

pass("Final standings preserved for all thirty organizations");

assert.deepEqual(
  archive.seasonStatistics,
  completed.gameSimulation!.seasonStatistics ?? null
);

pass("Available regular-season player statistics preserved");

assert.deepEqual(
  archive.postseason,
  completed.postseason
);

assert.equal(archive.postseason.series.length, 11);

pass("Complete postseason bracket archived");

assert.equal(
  archive.postseasonStatistics.length,
  12
);

assert.equal(
  archive.postseasonStatistics[0].teamId,
  expectedChampion
);

assert.equal(
  archive.postseasonStatistics[0].postseasonFinish,
  1
);

pass("Postseason statistics and finishing positions archived");

assert.equal(archive.teamRosters.length, 30);

for (const team of completed.teams) {
  const saved = archive.teamRosters.find(
    item => item.teamId === team.id
  )!;

  assert.deepEqual(
    saved.playerIds,
    team.playerIds
  );

  assert.equal(
    saved.payrollMillions,
    team.payrollMillions
  );

  assert.equal(
    saved.payrollKnown,
    team.payrollKnown
  );
}

pass("Organization rosters and payroll snapshots archived");

assert.deepEqual(
  archive.players,
  completed.players
);

pass("Historical player ownership and contract snapshots preserved");

assert.deepEqual(
  archive.transactions,
  completed.transactions.filter(
    transaction =>
      transaction.date <= completed.currentDate
  )
);

pass("Available transaction history archived");

assert.notEqual(
  archive.standings,
  completed.gameSimulation!.simulatedStandings
);

assert.notEqual(
  archive.postseason,
  completed.postseason
);

assert.notEqual(
  archive.players,
  completed.players
);

assert.notEqual(
  archive.teamRosters[0].playerIds,
  completed.teams[0].playerIds
);

pass("Historical records are independent deep snapshots");


const retrievalSnapshot =
  structuredClone(archived);

assert.deepEqual(
  getArchivedSeasons(completed),
  []
);

pass("Legacy franchises return empty historical records");

assert.equal(
  getLatestArchivedSeason(completed),
  null
);

pass("Missing historical seasons return null");

assert.equal(
  getArchivedSeasons(archived).length,
  1
);

pass("Completed season history retrieved");

assert.deepEqual(
  getArchivedSeason(archived, 2027),
  archive
);

pass("Specific historical season retrieved");

assert.equal(
  getArchivedSeason(archived, 2026),
  null
);

pass("Unavailable historical season returns null");

assert.deepEqual(
  getLatestArchivedSeason(archived),
  archive
);

pass("Latest completed season retrieved");

const championships =
  getChampionshipHistory(archived);

assert.equal(championships.length, 1);

assert.equal(
  championships[0].worldSeriesChampionTeamId,
  expectedChampion
);

assert.equal(
  championships[0].worldSeriesRunnerUpTeamId,
  expectedRunnerUp
);

pass("Historical championship records retrieved");

const championHistory =
  getHistoricalTeamSeasons(
    archived,
    expectedChampion
  );

assert.equal(championHistory.length, 1);

assert.equal(
  championHistory[0].worldSeriesChampion,
  true
);

assert.equal(
  championHistory[0].postseasonFinish,
  1
);

pass("Historical team postseason finishing position retrieved");

const championSummary =
  getHistoricalTeamSummary(
    archived,
    expectedChampion
  );

assert.equal(championSummary.seasonsCompleted, 1);
assert.equal(championSummary.postseasonAppearances, 1);
assert.equal(championSummary.leagueChampionships, 1);
assert.equal(championSummary.worldSeriesAppearances, 1);
assert.equal(championSummary.worldSeriesChampionships, 1);

pass("Franchise championship and appearance totals calculated");

assert.equal(
  championSummary.wins + championSummary.losses,
  162
);

assert.equal(
  championSummary.winningPercentage,
  championSummary.wins / 162
);

pass("Historical franchise win-loss totals calculated");

assert.deepEqual(
  championSummary.bestSeason,
  championHistory[0]
);

pass("Best historical regular season identified");

const runnerSummary =
  getHistoricalTeamSummary(
    archived,
    expectedRunnerUp
  );

assert.equal(runnerSummary.worldSeriesAppearances, 1);
assert.equal(runnerSummary.worldSeriesChampionships, 0);

pass("World Series runner-up distinguished from champion");

const nonPlayoffTeam = archived.teams.find(
  team =>
    !archive.postseason.qualifiers.some(
      qualifier => qualifier.teamId === team.id
    )
)!;

const nonPlayoffSummary =
  getHistoricalTeamSummary(
    archived,
    nonPlayoffTeam.id
  );

assert.equal(nonPlayoffSummary.postseasonAppearances, 0);
assert.equal(nonPlayoffSummary.worldSeriesChampionships, 0);
assert.equal(nonPlayoffSummary.seasons[0].postseasonFinish, null);

pass("Nonqualifying teams retain regular-season history");

const emptySummary =
  getHistoricalTeamSummary(
    completed,
    expectedChampion
  );

assert.equal(emptySummary.seasonsCompleted, 0);
assert.equal(emptySummary.winningPercentage, null);
assert.equal(emptySummary.bestSeason, null);

pass("Unplayed franchise history does not fabricate records");

const historicalRoster =
  getArchivedTeamRoster(
    archived,
    2027,
    expectedChampion
  )!;

assert.ok(historicalRoster);

assert.equal(
  historicalRoster.teamId,
  expectedChampion
);

assert.deepEqual(
  historicalRoster.playerIds,
  archive.teamRosters.find(
    team => team.teamId === expectedChampion
  )!.playerIds
);

pass("Historical organization roster retrieved");

const detached =
  getArchivedSeason(archived, 2027)!;

detached.teamRosters[0].payrollMillions += 100;

assert.deepEqual(
  archived,
  retrievalSnapshot
);

pass("Retrieved archives cannot mutate stored historical records");

const secondArchive = structuredClone(archive);

secondArchive.season = 2028;
secondArchive.standings.season = 2028;
secondArchive.postseason.season = 2028;
secondArchive.archivedDate = "2028-10-20";
secondArchive.regularSeasonCompletedDate = "2028-09-24";
secondArchive.postseasonCompletedDate = "2028-10-20";
secondArchive.postseason.completedDate = "2028-10-20";

const multiSeason: GMUniverse = {
  ...archived,
  season: 2029,
  currentDate: "2029-01-01",
  seasonHistory: {
    ...archived.seasonHistory!,
    archives: [
      archive,
      secondArchive,
    ],
  },
};

assert.deepEqual(
  getArchivedSeasons(multiSeason).map(
    item => item.season
  ),
  [2028, 2027]
);

pass("Multiple historical seasons ordered newest first");

const multiSummary =
  getHistoricalTeamSummary(
    multiSeason,
    expectedChampion
  );

assert.equal(multiSummary.seasonsCompleted, 2);
assert.equal(multiSummary.wins + multiSummary.losses, 324);
assert.equal(multiSummary.wins, championSummary.wins * 2);
assert.equal(multiSummary.worldSeriesChampionships, 2);
assert.equal(multiSummary.postseasonAppearances, 2);

pass("Franchise records accumulate across multiple seasons");

assert.equal(
  getLatestArchivedSeason(multiSeason)!.season,
  2028
);

pass("Latest archive selection supports multi-season franchises");

assert.throws(() =>
  getHistoricalTeamSummary(archived, -1)
);

assert.throws(() =>
  getArchivedSeason(archived, 0)
);

pass("Invalid historical queries rejected");

assert.deepEqual(
  getHistoricalTeamSummary(
    JSON.parse(JSON.stringify(multiSeason)),
    expectedChampion
  ),
  multiSummary
);

pass("Historical records remain reproducible after save serialization");

assert.deepEqual(
  archived,
  retrievalSnapshot
);

pass("Historical retrieval preserves original franchise state");

console.log();
console.log("ALL 22 SEASON HISTORY CHECKS PASSED");
