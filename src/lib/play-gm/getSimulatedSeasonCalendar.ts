import type {
  GMUniverse,
} from "./universeTypes";

import type {
  FranchisePhase,
} from "./getFranchiseCalendar";

export function getSimulatedSeasonCalendar(
  universe: GMUniverse,
  season: number
) {
  const simulation = universe.gameSimulation;

  if (simulation?.season === season) {
    const regular = simulation.games
      .filter(game => game.gameType === "regular-season")
      .map(game => game.date)
      .sort();

    const spring = simulation.games
      .filter(game => game.gameType === "spring-training")
      .map(game => game.date)
      .sort();

    if (regular.length > 0) {
      return {
        firstDate: regular[0],
        lastDate: regular[regular.length - 1],
        springTrainingStart: spring[0] ?? null,
      };
    }
  }

  const archive = universe.seasonHistory?.archives.find(
    entry => entry.season === season
  );

  if (archive) {
    // Archived seasons do not currently retain
    // their complete original game schedules.
    return {
      firstDate: `${season}-03-25`,
      lastDate: archive.regularSeasonCompletedDate,
      springTrainingStart: `${season}-02-20`,
    };
  }

  return null;
}

export function getFranchisePerformanceSourceSeason(
  universe: GMUniverse
): number {
  const archives =
    universe.seasonHistory?.archives ?? [];

  if (archives.length === 0) {
    return universe.season - 1;
  }

  return Math.min(
    universe.season - 1,
    Math.min(...archives.map(archive => archive.season)) - 1
  );
}

export function getPersistentFranchisePhase(
  universe: GMUniverse,
  fallback: FranchisePhase
): FranchisePhase {
  const calendar = getSimulatedSeasonCalendar(
    universe,
    universe.season
  );

  if (!calendar) {
    return fallback;
  }

  const date = universe.currentDate;

  if (
    universe.postseason?.status === "completed" &&
    universe.postseason.completedDate &&
    date > universe.postseason.completedDate
  ) {
    return "offseason";
  }

  if (date < calendar.firstDate) {
    return (
      calendar.springTrainingStart &&
      date >= calendar.springTrainingStart
    )
      ? "spring-training"
      : "offseason";
  }

  if (date <= calendar.lastDate) {
    return "regular-season";
  }

  return "postseason";
}
