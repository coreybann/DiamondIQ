import type { GMUniverse } from "./universeTypes";

import type {
  GMTeamLineupConfiguration,
} from "./teamLineupTypes";

export function initializeTeamLineupConfigurations(
  universe: GMUniverse
): GMUniverse {
  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    universe.teams.length !== 30 ||
    teamIds.size !== 30
  ) {
    throw new Error(
      "Lineup initialization requires 30 unique organizations."
    );
  }

  const existing =
    universe.teamLineupConfigurations ?? [];

  const configurations = new Map<
    number,
    GMTeamLineupConfiguration
  >();

  for (const configuration of existing) {
    if (
      !teamIds.has(configuration.teamId) ||
      configurations.has(configuration.teamId) ||
      configuration.modelVersion !== 1 ||
      configuration.season > universe.season
    ) {
      throw new Error("Invalid team lineup configuration.");
    }

    configurations.set(
      configuration.teamId,
      configuration
    );
  }

  if (
    existing.length === 30 &&
    existing.every(
      configuration =>
        configuration.season === universe.season
    )
  ) {
    return universe;
  }

  return {
    ...universe,
    teamLineupConfigurations: universe.teams.map(team => {
      const previous = configurations.get(team.id);

      if (previous) {
        if (previous.season === universe.season) {
          return previous;
        }

        return {
          ...previous,
          season: universe.season,
          updatedDate: universe.currentDate,
        };
      }

      return {
        modelVersion: 1,
        teamId: team.id,
        season: universe.season,
        updatedDate: universe.currentDate,
        battingLineups: [
          { opponentHand: "L", slots: [] },
          { opponentHand: "R", slots: [] },
        ],
        startingRotation: [],
        bullpen: [],
        lineupManagement: "automatic",
        pitchingManagement: "automatic",
      };
    }),
  };
}
