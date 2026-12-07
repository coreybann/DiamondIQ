import {
  assertManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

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

export function validateStartingRotation(
  universe: GMUniverse,
  teamId: number,
  rotation: readonly number[]
): void {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown rotation organization.");
  }

  if (rotation.length !== 5) {
    throw new Error(
      "A starting rotation requires five pitchers."
    );
  }

  if (new Set(rotation).size !== rotation.length) {
    throw new Error("Duplicate starting pitcher.");
  }

  for (const playerId of rotation) {
    const player = universe.players.find(
      entry => entry.id === playerId
    );

    if (
      !player ||
      player.organizationId !== teamId ||
      !team.playerIds.includes(playerId)
    ) {
      throw new Error(
        "Pitcher does not belong to rotation organization."
      );
    }

    if (
      player.rosterStatus !== "active" ||
      !player.onActiveRoster ||
      !player.onFortyMan
    ) {
      throw new Error(
        "Pitcher is unavailable for the starting rotation."
      );
    }

    if (
      !["P", "SP", "RP", "CP"].includes(
        player.position.toUpperCase()
      )
    ) {
      throw new Error(
        "Position player cannot occupy a rotation slot."
      );
    }
  }
}

export function updateTeamStartingRotation(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  rotation: readonly number[]
): GMUniverse {
  if (humanTeamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's rotation."
    );
  }

  assertManagementActionAuthorized(
    universe,
    humanTeamId,
    teamId,
    "pitchingManagement",
    "human"
  );

  validateStartingRotation(
    universe, teamId, rotation
  );

  const initialized =
    initializeTeamLineupConfigurations(universe);

  const starters = new Set(rotation);

  return {
    ...initialized,
    teamLineupConfigurations:
      initialized.teamLineupConfigurations!.map(entry =>
        entry.teamId === teamId
          ? {
              ...entry,
              startingRotation: [...rotation],
              bullpen: entry.bullpen.filter(
                assignment =>
                  !starters.has(assignment.playerId)
              ),
              pitchingManagement: "manual",
              updatedDate: universe.currentDate,
            }
          : entry
      ),
  };
}

export async function saveFranchiseStartingRotation(
  franchiseId: string,
  teamId: number,
  rotation: readonly number[],
  expectedRevision: number
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (franchise.teamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's rotation."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      updateTeamStartingRotation(
        universe,
        franchise.teamId,
        teamId,
        rotation
      ),
    expectedRevision
  );
}
