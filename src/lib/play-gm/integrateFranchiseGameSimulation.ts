import { getFranchisePerformanceSourceSeason } from "./getSimulatedSeasonCalendar";
import {
  runLeagueDevelopment,
} from "./runLeagueDevelopment";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMScheduledGame,
} from "./gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  initializeGameSimulation,
} from "./initializeGameSimulation";

import {
  loadGameSchedule,
} from "./loadGameSchedule";

import {
  loadSimulationPerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "./runDailyGameSimulation";

export type GMCalendarSimulationInputs = {
  franchiseSeed: string;
  schedule?: GMScheduledGame[];
  profiles?: GMLeaguePerformanceProfiles;
};

const profileCache = new Map<
  number,
  Promise<GMLeaguePerformanceProfiles>
>();

function loadCachedProfiles(
  season: number
): Promise<GMLeaguePerformanceProfiles> {
  const existing = profileCache.get(season);

  if (existing) return existing;

  const request = loadSimulationPerformanceProfiles(
    season
  ).catch(error => {
    profileCache.delete(season);
    throw error;
  });

  profileCache.set(season, request);

  return request;
}

export async function loadCalendarSimulationInputs(
  universe: GMUniverse,
  franchiseSeed: string
): Promise<GMCalendarSimulationInputs> {
  if (
    universe.gameSimulation &&
    universe.gameSimulation.season !== universe.season
  ) {
    throw new Error(
      "Previous simulation season requires archival."
    );
  }

  const schedule = universe.gameSimulation
    ? undefined
    : await loadGameSchedule(
        universe.season,
        universe.teams.map(team => team.id)
      );

  const games =
    schedule ?? universe.gameSimulation?.games ?? [];

  const nextDate = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  nextDate.setUTCDate(nextDate.getUTCDate() + 1);

  const targetDate = nextDate.toISOString().slice(0, 10);

  const requiresProfiles = games.some(game =>
    game.status === "scheduled" &&
    game.date <= targetDate
  );

  return {
    franchiseSeed,
    schedule,
    profiles: requiresProfiles
      ? await loadCachedProfiles(
          getFranchisePerformanceSourceSeason(universe)
        )
      : undefined,
  };
}

function integrateFranchiseGameSimulationCore(
  universe: GMUniverse,
  inputs: GMCalendarSimulationInputs
) {
  let current = universe;

  if (!current.gameSimulation) {
    if (!inputs.schedule) {
      throw new Error("Franchise game schedule is missing.");
    }

    current = initializeGameSimulation(
      current,
      inputs.schedule
    );
  }

  const simulation = current.gameSimulation!;

  if (simulation.season !== current.season) {
    throw new Error("Simulation season mismatch.");
  }

  if (simulation.games.some(game =>
    game.status === "scheduled" &&
    game.date < current.currentDate
  )) {
    throw new Error(
      "Earlier scheduled games must be resolved before advancing."
    );
  }

  const hasGames = simulation.games.some(game =>
    game.date === current.currentDate &&
    game.status === "scheduled"
  );

  if (!hasGames) {
    return {
      universe: current,
      summary: {
        date: current.currentDate,
        scheduledGames: 0,
        completedGames: 0,
        springTrainingGames: 0,
        regularSeasonGames: 0,
        postseasonGames: 0,
        totalRuns: 0,
        completedGameIds: [] as string[],
      },
    };
  }

  if (!inputs.profiles) {
    throw new Error("Player performance profiles are missing.");
  }

  return runDailyGameSimulation(
    current,
    inputs.franchiseSeed,
    inputs.profiles, true);
}


export function integrateFranchiseGameSimulation(
  universe: GMUniverse,
  inputs: GMCalendarSimulationInputs
) {
  const developed = inputs.profiles
    ? runLeagueDevelopment(
        universe,
        inputs.profiles,
        inputs.franchiseSeed
      )
    : null;

  const result =
    integrateFranchiseGameSimulationCore(
      developed?.universe ?? universe,
      inputs
    );

  return {
    ...result,
    developmentSummary:
      developed?.summary ?? null,
  };
}
