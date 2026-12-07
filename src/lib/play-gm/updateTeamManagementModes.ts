import type {
  GMUniverse,
} from "./universeTypes";

import {
  initializeTeamLineupConfigurations,
} from "./initializeTeamLineupConfigurations";

import {
  getFranchise,
} from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

export type GMManagementMode = "automatic" | "manual";

export type GMManagementModeChanges = {
  lineupManagement?: GMManagementMode;
  pitchingManagement?: GMManagementMode;
};

export function updateTeamManagementModes(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  changes: GMManagementModeChanges
): GMUniverse {
  if (humanTeamId !== teamId) {
    throw new Error(
      "Cannot manage another organization."
    );
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown organization.");
  }

  for (const mode of [
    changes.lineupManagement,
    changes.pitchingManagement,
  ]) {
    if (
      mode !== undefined &&
      mode !== "automatic" &&
      mode !== "manual"
    ) {
      throw new Error("Invalid management mode.");
    }
  }

  const initialized =
    initializeTeamLineupConfigurations(universe);

  const current =
    initialized.teamLineupConfigurations!.find(
      entry => entry.teamId === teamId
    )!;

  const lineupManagement =
    changes.lineupManagement ??
    current.lineupManagement;

  const pitchingManagement =
    changes.pitchingManagement ??
    current.pitchingManagement;

  if (
    lineupManagement === current.lineupManagement &&
    pitchingManagement === current.pitchingManagement
  ) {
    return initialized;
  }

  return {
    ...initialized,
    teamLineupConfigurations:
      initialized.teamLineupConfigurations!.map(entry =>
        entry.teamId === teamId
          ? {
              ...entry,
              lineupManagement,
              pitchingManagement,
              updatedDate: universe.currentDate,
            }
          : entry
      ),
  };
}

export async function saveFranchiseManagementModes(
  franchiseId: string,
  teamId: number,
  changes: GMManagementModeChanges,
  expectedRevision: number
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (franchise.teamId !== teamId) {
    throw new Error(
      "Cannot manage another organization."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      updateTeamManagementModes(
        universe,
        franchise.teamId,
        teamId,
        changes
      ),
    expectedRevision
  );
}
