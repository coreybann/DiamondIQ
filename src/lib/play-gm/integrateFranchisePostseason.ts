import type {
  GMUniverse,
} from "./universeTypes";

import {
  initializePostseasonQualification,
} from "./initializePostseasonQualification";

import {
  initializePostseasonBracket,
} from "./initializePostseasonBracket";

import {
  coordinatePostseasonCalendar,
} from "./postseasonCalendar";

import {
  processAndResolvePostseasonGame,
  resolvePostseasonSeries,
} from "./resolvePostseasonSeries";

import {
  advancePostseasonRound,
} from "./advancePostseasonRound";

import {
  initializeWorldSeries,
} from "./initializeWorldSeries";

import {
  completePostseason,
} from "./completePostseason";

export type GMPostseasonIntegrationSummary = {
  qualified: boolean;
  gamesProcessed: number;
  seriesResolved: number;
  gamesCancelled: number;
  roundsAdvanced: number;
  gamesScheduled: number;
  championshipCompleted: boolean;
};

export function integrateFranchisePostseason(
  universe: GMUniverse
): {
  universe: GMUniverse;
  summary: GMPostseasonIntegrationSummary;
} {
  const summary: GMPostseasonIntegrationSummary = {
    qualified: false,
    gamesProcessed: 0,
    seriesResolved: 0,
    gamesCancelled: 0,
    roundsAdvanced: 0,
    gamesScheduled: 0,
    championshipCompleted: false,
  };

  let current = universe;

  if (!current.gameSimulation) {
    return { universe: current, summary };
  }

  if (
    current.gameSimulation.season !== current.season ||
    (
      current.postseason &&
      current.postseason.season !== current.season
    )
  ) {
    throw new Error("Postseason integration season mismatch.");
  }

  if (current.postseason?.status === "completed") {
    return { universe: current, summary };
  }

  if (
    !current.postseason ||
    current.postseason.status ===
      "awaiting-qualification"
  ) {
    const regularGames =
      current.gameSimulation.games.filter(
        game => game.gameType === "regular-season"
      );

    const regularSeasonComplete =
      regularGames.length === 2430 &&
      regularGames.every(
        game =>
          game.status === "completed" &&
          game.result !== null &&
          game.result.completedDate <= current.currentDate
      );

    if (!regularSeasonComplete) {
      return { universe: current, summary };
    }

    current =
      initializePostseasonQualification(current);

    summary.qualified = true;
  }

  if (current.postseason?.status === "qualified") {
    current = initializePostseasonBracket(current);
  }

  if (current.postseason?.status !== "in-progress") {
    return { universe: current, summary };
  }

  const processedIds = new Set(
    current.postseason.processedGameIds
  );

  const completedGames =
    current.gameSimulation!.games
      .filter(
        game =>
          game.gameType === "postseason" &&
          game.status === "completed" &&
          !processedIds.has(game.id)
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.gameNumber - b.gameNumber ||
          a.id.localeCompare(b.id)
      );

  for (const game of completedGames) {
    const result =
      processAndResolvePostseasonGame(
        current,
        game.id
      );

    current = result.universe;

    if (result.processed) {
      summary.gamesProcessed++;
    }

    if (result.resolution?.resolved) {
      summary.seriesResolved++;

      summary.gamesCancelled +=
        result.resolution.cancelledGameIds.length;
    }
  }

  const completedSeries =
    current.postseason!.series.filter(
      item =>
        item.round === current.postseason!.currentRound &&
        item.status === "completed"
    );

  for (const item of completedSeries) {
    const resolution =
      resolvePostseasonSeries(
        current,
        item.id
      );

    current = resolution.universe;

    if (resolution.resolved) {
      summary.seriesResolved++;

      summary.gamesCancelled +=
        resolution.cancelledGameIds.length;
    }
  }

  const previousRound =
    current.postseason!.currentRound;

  current = advancePostseasonRound(current);

  current = initializeWorldSeries(current);

  if (
    current.postseason!.currentRound !== previousRound
  ) {
    summary.roundsAdvanced++;
  }

  const completedUniverse = completePostseason(current);

  current = completedUniverse;

  if (completedUniverse.postseason?.status === "completed") {
    summary.championshipCompleted = true;

    return { universe: current, summary };
  }

  const previousGameCount =
    current.gameSimulation!.games.length;

  current = coordinatePostseasonCalendar(current);

  summary.gamesScheduled =
    current.gameSimulation!.games.length -
    previousGameCount;

  return { universe: current, summary };
}
