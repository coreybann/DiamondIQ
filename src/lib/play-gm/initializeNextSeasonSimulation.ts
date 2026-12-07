import type {
  GMUniverse,
} from "./universeTypes";

import {
  generateFutureSeasonSchedule,
} from "./generateFutureSeasonSchedule";

import {
  initializeGameSimulation,
} from "./initializeGameSimulation";

export function initializeNextSeasonSimulation(
  universe: GMUniverse,
  franchiseSeed: string
): GMUniverse {
  if (!franchiseSeed.trim()) {
    throw new Error("Franchise schedule seed required.");
  }

  const archive = universe.seasonHistory?.archives.find(
    entry => entry.season === universe.season - 1
  );

  if (!archive) {
    throw new Error(
      "Previous season archive required."
    );
  }

  if (
    universe.currentDate <= archive.postseasonCompletedDate
  ) {
    throw new Error(
      "New-season initialization cannot precede offseason."
    );
  }

  if (universe.gameSimulation) {
    if (
      universe.gameSimulation.season !== universe.season
    ) {
      throw new Error(
        "Stale game simulation belongs to another season."
      );
    }

    return universe;
  }

  const schedule = generateFutureSeasonSchedule(
    universe.season,
    universe.teams.map(team => team.id),
    franchiseSeed
  );

  if (
    schedule.some(
      game => game.date < universe.currentDate
    )
  ) {
    throw new Error(
      "New-season initialization cannot skip scheduled games."
    );
  }

  const initialized = initializeGameSimulation(
    universe,
    schedule
  );

  const simulation = initialized.gameSimulation;

  if (
    !simulation ||
    simulation.season !== universe.season
  ) {
    throw new Error(
      "New-season simulation initialization failed."
    );
  }

  return {
    ...initialized,
    gameSimulation: {
      ...simulation,
      simulatedStandings: {
        season: universe.season,
        processedGameIds: [],
        teams: universe.teams.map(team => ({
          teamId: team.id,
          wins: 0,
          losses: 0,
          runsScored: 0,
          runsAllowed: 0,
          homeWins: 0,
          homeLosses: 0,
          awayWins: 0,
          awayLosses: 0,
          streak: 0,
          lastTen: [],
        })),
      },
    },
  };
}
