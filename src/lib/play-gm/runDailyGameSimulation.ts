import { processGameHealth } from "./processGameHealth";
import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  buildSimulationGameMatchup,
} from "./buildSimulationGameTeam";

import {
  completeSimulatedGame,
} from "./completeSimulatedGame";

export type GMDailyGameSimulationSummary = {
  date: string;
  scheduledGames: number;
  completedGames: number;
  springTrainingGames: number;
  regularSeasonGames: number;
  postseasonGames: number;
  totalRuns: number;
  completedGameIds: string[];
};

export type GMDailyGameSimulationResult = {
  universe: GMUniverse;
  summary: GMDailyGameSimulationSummary;
};

export function runDailyGameSimulation(
  universe: GMUniverse,
  franchiseSeed: string,
  profiles: GMLeaguePerformanceProfiles,
  processHealth = false
): GMDailyGameSimulationResult {
  const summary: GMDailyGameSimulationSummary = {
    date: universe.currentDate,
    scheduledGames: 0,
    completedGames: 0,
    springTrainingGames: 0,
    regularSeasonGames: 0,
    postseasonGames: 0,
    totalRuns: 0,
    completedGameIds: [],
  };

  const simulation = universe.gameSimulation;

  if (!simulation) {
    return { universe, summary };
  }

  if (simulation.season !== universe.season) {
    throw new Error("Game simulation season mismatch.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Franchise simulation seed required.");
  }

  if (
    simulation.lastSimulatedDate &&
    simulation.lastSimulatedDate > universe.currentDate
  ) {
    throw new Error("Cannot simulate an earlier franchise date.");
  }

  if (
    simulation.games.some(game =>
      game.status === "scheduled" &&
      game.date < universe.currentDate
    )
  ) {
    throw new Error("Earlier scheduled games remain incomplete.");
  }

  const scheduled = simulation.games
    .filter(game =>
      game.date === universe.currentDate &&
      game.status === "scheduled"
    )
    .sort((a, b) =>
      a.gameNumber - b.gameNumber ||
      a.id.localeCompare(b.id)
    );

  summary.scheduledGames = scheduled.length;

  if (scheduled.length === 0) {
    return { universe, summary };
  }

  let current = universe;

  for (const game of scheduled) {
    try {
      const { home, away } = buildSimulationGameMatchup(
        current,
        game,
        profiles
      );

      current = completeSimulatedGame(
        current,
        franchiseSeed,
        game.id,
        home,
        away
      );

      if (processHealth) {
        current = processGameHealth(
          current,
          game.id,
          franchiseSeed
        ).universe;
      }


      const completed =
        current.gameSimulation?.games.find(
          candidate => candidate.id === game.id
        );

      if (
        !completed ||
        completed.status !== "completed" ||
        !completed.result
      ) {
        throw new Error("Game completion failed.");
      }

      summary.completedGames++;
      summary.completedGameIds.push(game.id);

      summary.totalRuns +=
        completed.result.homeRuns +
        completed.result.awayRuns;

      switch (game.gameType) {
        case "spring-training":
          summary.springTrainingGames++;
          break;

        case "regular-season":
          summary.regularSeasonGames++;
          break;

        case "postseason":
          summary.postseasonGames++;
          break;
      }
    } catch (error) {
      const reason = error instanceof Error
        ? error.message
        : String(error);

      throw new Error(
        "Daily simulation blocked by game " +
        game.id + ": " + reason
      );
    }
  }

  return {
    universe: current,
    summary,
  };
}
