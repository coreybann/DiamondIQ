import {
  getFranchise,
} from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

import {
  initializeTeamLineupConfigurations,
} from "./initializeTeamLineupConfigurations";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMTeamLineupConfiguration,
} from "./teamLineupTypes";

export function getTeamLineupConfiguration(
  universe: GMUniverse,
  teamId: number
): GMTeamLineupConfiguration {
  const initialized =
    initializeTeamLineupConfigurations(universe);

  const configuration =
    initialized.teamLineupConfigurations!.find(
      entry => entry.teamId === teamId
    );

  if (!configuration) {
    throw new Error("Team lineup configuration not found.");
  }

  return structuredClone(configuration);
}

export async function persistTeamLineupConfigurations(
  franchiseId: string
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  const initialized =
    initializeTeamLineupConfigurations(
      franchise.universe
    );

  if (initialized === franchise.universe) {
    return {
      franchise,
      changed: false,
    };
  }

  const saved = await updateFranchiseUniverse(
    franchiseId,
    initializeTeamLineupConfigurations,
    franchise.revision ?? 0
  );

  return {
    franchise: saved,
    changed: true,
  };
}
