import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonRound,
  GMPostseasonState,
} from "./postseasonTypes";

export const MLB_POSTSEASON_RULES = Object.freeze({
  qualifyingTeams: 12,
  teamsPerLeague: 6,
  divisionWinnersPerLeague: 3,
  wildCardsPerLeague: 3,
  firstRoundByesPerLeague: 2,
});

export function getPostseasonSeriesFormat(
  round: GMPostseasonRound
): {
  bestOf: 3 | 5 | 7;
  winsRequired: number;
} {
  switch (round) {
    case "wild-card":
      return {
        bestOf: 3,
        winsRequired: 2,
      };

    case "division-series":
      return {
        bestOf: 5,
        winsRequired: 3,
      };

    case "championship-series":
    case "world-series":
      return {
        bestOf: 7,
        winsRequired: 4,
      };

    default:
      throw new Error("Unknown postseason round.");
  }
}

export function initializePostseason(
  universe: GMUniverse
): GMUniverse {
  if (
    !Number.isInteger(universe.season) ||
    universe.season < 2022 ||
    universe.season > 9999
  ) {
    throw new Error("Unsupported postseason season.");
  }

  const timestamp = Date.parse(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== universe.currentDate
  ) {
    throw new Error("Invalid postseason initialization date.");
  }

  const teamIds = universe.teams.map(
    team => team.id
  );

  if (
    teamIds.length !== 30 ||
    new Set(teamIds).size !== 30 ||
    teamIds.some(
      id => !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error(
      "Postseason requires 30 unique MLB organizations."
    );
  }

  if (universe.postseason) {
    if (
      universe.postseason.season !== universe.season
    ) {
      throw new Error("Postseason season mismatch.");
    }

    if (universe.postseason.modelVersion !== 1) {
      throw new Error("Unsupported postseason model.");
    }

    return universe;
  }

  const postseason: GMPostseasonState = {
    modelVersion: 1,
    season: universe.season,
    initializedDate: universe.currentDate,
    status: "awaiting-qualification",
    currentRound: null,
    qualifiers: [],
    series: [],
    processedGameIds: [],
    americanLeagueChampionTeamId: null,
    nationalLeagueChampionTeamId: null,
    worldSeriesChampionTeamId: null,
    worldSeriesRunnerUpTeamId: null,
    completedDate: null,
  };

  return {
    ...universe,
    postseason,
  };
}
