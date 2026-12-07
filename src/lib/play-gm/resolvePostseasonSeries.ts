import type {
  GMUniverse,
} from "./universeTypes";

import {
  processPostseasonGameResult,
} from "./processPostseasonGameResult";

export type GMPostseasonSeriesResolution = {
  universe: GMUniverse;
  resolved: boolean;
  eliminatedTeamId: number;
  advancingTeamId: number;
  cancelledGameIds: string[];
};

export function resolvePostseasonSeries(
  universe: GMUniverse,
  seriesId: string
): GMPostseasonSeriesResolution {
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

  const matches = postseason.series.filter(
    item => item.id === seriesId
  );

  if (matches.length !== 1) {
    throw new Error("Invalid postseason series identifier.");
  }

  const series = matches[0];

  if (
    series.status !== "completed" ||
    series.winnerTeamId === null ||
    series.loserTeamId === null ||
    series.completedDate === null ||
    series.completedDate > universe.currentDate
  ) {
    throw new Error("Completed postseason series required.");
  }

  const participants = [
    series.higherSeedTeamId,
    series.lowerSeedTeamId,
  ];

  if (
    series.winnerTeamId === series.loserTeamId ||
    !participants.includes(series.winnerTeamId) ||
    !participants.includes(series.loserTeamId)
  ) {
    throw new Error("Invalid postseason series outcome.");
  }

  const winnerWins =
    series.winnerTeamId === series.higherSeedTeamId
      ? series.higherSeedWins
      : series.lowerSeedWins;

  const loserWins =
    series.loserTeamId === series.higherSeedTeamId
      ? series.higherSeedWins
      : series.lowerSeedWins;

  if (
    winnerWins !== series.winsRequired ||
    loserWins >= series.winsRequired ||
    loserWins < 0 ||
    series.completedGameIds.length !==
      winnerWins + loserWins ||
    series.gameIds.length !== series.bestOf ||
    new Set(series.gameIds).size !== series.bestOf
  ) {
    throw new Error("Inconsistent postseason series results.");
  }

  const winners = postseason.qualifiers.filter(
    team => team.teamId === series.winnerTeamId
  );

  const losers = postseason.qualifiers.filter(
    team => team.teamId === series.loserTeamId
  );

  if (
    winners.length !== 1 ||
    losers.length !== 1
  ) {
    throw new Error("Invalid postseason qualifiers.");
  }

  const winner = winners[0];
  const loser = losers[0];

  const games = simulation.games.filter(
    game => series.gameIds.includes(game.id)
  );

  if (
    games.length !== series.gameIds.length ||
    new Set(games.map(game => game.id)).size !==
      series.gameIds.length
  ) {
    throw new Error("Missing or duplicate postseason games.");
  }

  const completedIds = new Set(
    series.completedGameIds
  );

  if (
    completedIds.size !== series.completedGameIds.length ||
    series.completedGameIds.some(
      (id, index) =>
        series.gameIds[index] !== id ||
        !postseason.processedGameIds.includes(id)
    )
  ) {
    throw new Error("Invalid postseason processing history.");
  }

  for (const game of games) {
    if (
      game.gameType !== "postseason" ||
      game.season !== universe.season ||
      game.homeTeamId === game.awayTeamId ||
      !participants.includes(game.homeTeamId) ||
      !participants.includes(game.awayTeamId)
    ) {
      throw new Error("Invalid postseason game assignment.");
    }

    if (completedIds.has(game.id)) {
      if (
        game.status !== "completed" ||
        game.result === null
      ) {
        throw new Error("Missing completed postseason result.");
      }
    } else if (
      (
        game.status !== "scheduled" &&
        game.status !== "cancelled"
      ) ||
      game.result !== null ||
      game.date <= series.completedDate
    ) {
      throw new Error("Invalid remaining postseason game.");
    }
  }

  const cancelledGameIds = games
    .filter(game =>
      !completedIds.has(game.id) &&
      game.status === "scheduled"
    )
    .map(game => game.id);

  if (loser.eliminated) {
    if (
      loser.eliminatedRound !== series.round ||
      cancelledGameIds.length !== 0
    ) {
      throw new Error("Inconsistent postseason elimination state.");
    }

    return {
      universe,
      resolved: false,
      eliminatedTeamId: loser.teamId,
      advancingTeamId: winner.teamId,
      cancelledGameIds: [],
    };
  }

  if (
    postseason.status !== "in-progress" ||
    postseason.currentRound !== series.round ||
    winner.eliminated ||
    loser.eliminatedRound !== null
  ) {
    throw new Error("Series cannot be resolved in current round.");
  }

  const cancellationIds = new Set(
    cancelledGameIds
  );

  const updated: GMUniverse = {
    ...universe,
    postseason: {
      ...postseason,
      qualifiers: postseason.qualifiers.map(team =>
        team.teamId === loser.teamId
          ? {
              ...team,
              eliminated: true,
              eliminatedRound: series.round,
            }
          : team
      ),
    },
    gameSimulation: {
      ...simulation,
      games: simulation.games.map(game =>
        cancellationIds.has(game.id)
          ? {
              ...game,
              status: "cancelled",
              result: null,
            }
          : game
      ),
    },
  };

  return {
    universe: updated,
    resolved: true,
    eliminatedTeamId: loser.teamId,
    advancingTeamId: winner.teamId,
    cancelledGameIds,
  };
}

export function processAndResolvePostseasonGame(
  universe: GMUniverse,
  gameId: string
) {
  const processed = processPostseasonGameResult(
    universe,
    gameId
  );

  const resolution =
    processed.series.status === "completed"
      ? resolvePostseasonSeries(
          processed.universe,
          processed.series.id
        )
      : null;

  return {
    ...processed,
    universe:
      resolution?.universe ?? processed.universe,
    resolution,
  };
}
