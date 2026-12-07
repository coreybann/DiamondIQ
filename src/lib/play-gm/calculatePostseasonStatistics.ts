import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonLeague,
  GMPostseasonRound,
} from "./postseasonTypes";

export type GMPostseasonTeamStatistics = {
  teamId: number;
  league: GMPostseasonLeague;
  seed: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winningPercentage: number | null;
  runsScored: number;
  runsAllowed: number;
  runDifferential: number;
  homeWins: number;
  homeLosses: number;
  awayWins: number;
  awayLosses: number;
  seriesWins: number;
  seriesLosses: number;
  eliminated: boolean;
  eliminatedRound: GMPostseasonRound | null;
  leagueChampion: boolean;
  worldSeriesChampion: boolean;
  worldSeriesRunnerUp: boolean;
  postseasonFinish: number | null;
};

export function calculatePostseasonStatistics(
  universe: GMUniverse
): GMPostseasonTeamStatistics[] {
  const postseason = universe.postseason;
  const simulation = universe.gameSimulation;

  if (!postseason) {
    return [];
  }

  if (
    postseason.season !== universe.season ||
    !simulation ||
    simulation.season !== universe.season
  ) {
    throw new Error("Current postseason statistics required.");
  }

  const records = new Map<
    number,
    GMPostseasonTeamStatistics
  >();

  for (const team of postseason.qualifiers) {
    if (records.has(team.teamId)) {
      throw new Error("Duplicate postseason qualifier.");
    }

    records.set(team.teamId, {
      teamId: team.teamId,
      league: team.league,
      seed: team.seed,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      winningPercentage: null,
      runsScored: 0,
      runsAllowed: 0,
      runDifferential: 0,
      homeWins: 0,
      homeLosses: 0,
      awayWins: 0,
      awayLosses: 0,
      seriesWins: 0,
      seriesLosses: 0,
      eliminated: team.eliminated,
      eliminatedRound: team.eliminatedRound,
      leagueChampion:
        team.teamId ===
          postseason.americanLeagueChampionTeamId ||
        team.teamId ===
          postseason.nationalLeagueChampionTeamId,
      worldSeriesChampion:
        team.teamId ===
          postseason.worldSeriesChampionTeamId,
      worldSeriesRunnerUp:
        team.teamId ===
          postseason.worldSeriesRunnerUpTeamId,
      postseasonFinish: null,
    });
  }

  const processedIds = new Set(
    postseason.processedGameIds
  );

  if (
    processedIds.size !==
      postseason.processedGameIds.length
  ) {
    throw new Error("Duplicate processed postseason game.");
  }

  const games = simulation.games.filter(
    game => processedIds.has(game.id)
  );

  if (
    games.length !== processedIds.size ||
    new Set(games.map(game => game.id)).size !==
      processedIds.size
  ) {
    throw new Error("Missing or duplicate postseason result.");
  }

  for (const game of games) {
    if (
      game.gameType !== "postseason" ||
      game.season !== universe.season ||
      game.status !== "completed" ||
      game.result === null
    ) {
      throw new Error("Invalid postseason statistics game.");
    }

    const home = records.get(game.homeTeamId);
    const away = records.get(game.awayTeamId);

    const result = game.result;

    if (
      !home ||
      !away ||
      home === away ||
      !Number.isSafeInteger(result.homeRuns) ||
      !Number.isSafeInteger(result.awayRuns) ||
      result.homeRuns < 0 ||
      result.awayRuns < 0 ||
      result.homeRuns === result.awayRuns
    ) {
      throw new Error("Invalid postseason statistics result.");
    }

    const homeWon =
      result.homeRuns > result.awayRuns;

    if (
      result.winningTeamId !==
        (homeWon ? home.teamId : away.teamId) ||
      result.losingTeamId !==
        (homeWon ? away.teamId : home.teamId)
    ) {
      throw new Error("Postseason score conflicts with winner.");
    }

    home.gamesPlayed++;
    away.gamesPlayed++;

    home.runsScored += result.homeRuns;
    home.runsAllowed += result.awayRuns;

    away.runsScored += result.awayRuns;
    away.runsAllowed += result.homeRuns;

    if (homeWon) {
      home.wins++;
      home.homeWins++;
      away.losses++;
      away.awayLosses++;
    } else {
      away.wins++;
      away.awayWins++;
      home.losses++;
      home.homeLosses++;
    }
  }

  for (const series of postseason.series) {
    if (series.status !== "completed") {
      continue;
    }

    const winner = records.get(
      series.winnerTeamId ?? -1
    );

    const loser = records.get(
      series.loserTeamId ?? -1
    );

    if (!winner || !loser || winner === loser) {
      throw new Error("Invalid postseason series statistics.");
    }

    winner.seriesWins++;
    loser.seriesLosses++;
  }

  const result = [...records.values()];

  for (const team of result) {
    team.winningPercentage =
      team.gamesPlayed > 0
        ? team.wins / team.gamesPlayed
        : null;

    team.runDifferential =
      team.runsScored - team.runsAllowed;
  }

  if (postseason.status === "completed") {
    const finishTier = (
      team: GMPostseasonTeamStatistics
    ): number => {
      if (team.worldSeriesChampion) return 0;
      if (team.worldSeriesRunnerUp) return 1;

      switch (team.eliminatedRound) {
        case "championship-series":
          return 2;
        case "division-series":
          return 3;
        case "wild-card":
          return 4;
        default:
          throw new Error("Invalid postseason finishing position.");
      }
    };

    const regularRecords = new Map(
      postseason.qualifiers.map(team => [
        team.teamId,
        team.regularSeasonWins,
      ])
    );

    result.sort(
      (a, b) =>
        finishTier(a) - finishTier(b) ||
        regularRecords.get(b.teamId)! -
          regularRecords.get(a.teamId)! ||
        a.teamId - b.teamId
    );

    result.forEach((team, index) => {
      team.postseasonFinish = index + 1;
    });
  } else {
    result.sort(
      (a, b) =>
        a.league.localeCompare(b.league) ||
        a.seed - b.seed
    );
  }

  return result;
}
