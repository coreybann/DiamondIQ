import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonSeries,
} from "./postseasonTypes";

export type GMPostseasonGameProcessingResult = {
  universe: GMUniverse;
  series: GMPostseasonSeries;
  processed: boolean;
  seriesClinched: boolean;
};

export function processPostseasonGameResult(
  universe: GMUniverse,
  gameId: string
): GMPostseasonGameProcessingResult {
  const postseason = universe.postseason;
  const simulation = universe.gameSimulation;

  if (
    !postseason ||
    !simulation ||
    postseason.season !== universe.season ||
    simulation.season !== universe.season
  ) {
    throw new Error("Current postseason state required.");
  }

  const matchingGames = simulation.games.filter(
    game => game.id === gameId
  );

  if (matchingGames.length !== 1) {
    throw new Error("Invalid postseason game identifier.");
  }

  const game = matchingGames[0];

  if (
    game.gameType !== "postseason" ||
    game.season !== universe.season ||
    game.status !== "completed" ||
    game.result === null
  ) {
    throw new Error("Completed postseason game required.");
  }

  const matchingSeries = postseason.series.filter(
    item => item.gameIds.includes(gameId)
  );

  if (matchingSeries.length !== 1) {
    throw new Error("Invalid postseason series assignment.");
  }

  const series = matchingSeries[0];

  if (postseason.processedGameIds.includes(gameId)) {
    if (!series.completedGameIds.includes(gameId)) {
      throw new Error("Inconsistent postseason processing history.");
    }

    return {
      universe,
      series,
      processed: false,
      seriesClinched: false,
    };
  }

  if (
    postseason.status !== "in-progress" ||
    postseason.currentRound !== series.round ||
    series.status === "completed" ||
    series.season !== universe.season ||
    series.completedGameIds.includes(gameId)
  ) {
    throw new Error("Series cannot accept additional game results.");
  }

  if (
    series.startDate === null ||
    game.date < series.startDate ||
    game.date > universe.currentDate ||
    game.result.completedDate < game.date ||
    game.result.completedDate > universe.currentDate
  ) {
    throw new Error("Invalid postseason game completion date.");
  }

  const participants = [
    series.higherSeedTeamId,
    series.lowerSeedTeamId,
  ];

  if (
    game.homeTeamId === game.awayTeamId ||
    !participants.includes(game.homeTeamId) ||
    !participants.includes(game.awayTeamId)
  ) {
    throw new Error("Postseason game participants do not match series.");
  }

  const result = game.result;

  if (
    !Number.isSafeInteger(result.homeRuns) ||
    !Number.isSafeInteger(result.awayRuns) ||
    result.homeRuns < 0 ||
    result.awayRuns < 0 ||
    result.homeRuns === result.awayRuns
  ) {
    throw new Error("Invalid postseason game score.");
  }

  const winnerTeamId =
    result.homeRuns > result.awayRuns
      ? game.homeTeamId
      : game.awayTeamId;

  const loserTeamId =
    winnerTeamId === game.homeTeamId
      ? game.awayTeamId
      : game.homeTeamId;

  if (
    result.winningTeamId !== winnerTeamId ||
    result.losingTeamId !== loserTeamId
  ) {
    throw new Error("Postseason result conflicts with game score.");
  }

  const completedCount =
    series.completedGameIds.length;

  if (
    series.higherSeedWins +
      series.lowerSeedWins !== completedCount ||
    series.higherSeedWins >= series.winsRequired ||
    series.lowerSeedWins >= series.winsRequired ||
    game.gameNumber !== completedCount + 1 ||
    series.gameIds[completedCount] !== gameId
  ) {
    throw new Error("Invalid postseason game processing order.");
  }

  const higherSeedWins =
    series.higherSeedWins +
    Number(winnerTeamId === series.higherSeedTeamId);

  const lowerSeedWins =
    series.lowerSeedWins +
    Number(winnerTeamId === series.lowerSeedTeamId);

  const seriesClinched =
    higherSeedWins === series.winsRequired ||
    lowerSeedWins === series.winsRequired;

  const updatedSeries: GMPostseasonSeries = {
    ...series,
    higherSeedWins,
    lowerSeedWins,
    completedGameIds: [
      ...series.completedGameIds,
      gameId,
    ],
    status: seriesClinched
      ? "completed"
      : "in-progress",
    winnerTeamId: seriesClinched
      ? winnerTeamId
      : null,
    loserTeamId: seriesClinched
      ? loserTeamId
      : null,
    completedDate: seriesClinched
      ? result.completedDate
      : null,
  };

  return {
    universe: {
      ...universe,
      postseason: {
        ...postseason,
        processedGameIds: [
          ...postseason.processedGameIds,
          gameId,
        ],
        series: postseason.series.map(item =>
          item.id === series.id
            ? updatedSeries
            : item
        ),
      },
    },
    series: updatedSeries,
    processed: true,
    seriesClinched,
  };
}
