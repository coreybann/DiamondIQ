import type {
  GMUniverse,
} from "./universeTypes";

import {
  rolloverMinorLeagueSeason,
} from "./minorLeagueSeasonHistory";

import {
  runDailyMinorLeagueSimulation,
} from "./runDailyMinorLeagueSimulation";

import {
  runAIMinorLeagueManagement,
} from "./runAIMinorLeagueManagement";

export function integrateFranchiseMinorLeagues(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
): GMUniverse {
  const prepared =
    rolloverMinorLeagueSeason(universe);

  const daily =
    runDailyMinorLeagueSimulation(
      prepared,
      franchiseSeed
    );

  if (!daily.processed) {
    return daily.universe;
  }

  return runAIMinorLeagueManagement(
    daily.universe,
    humanTeamId
  ).universe;
}
