import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMBullpenAssignment,
  GMBullpenRole,
} from "./teamLineupTypes";

import {
  initializeTeamLineupConfigurations,
} from "./initializeTeamLineupConfigurations";

import {
  getFranchise,
} from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

export const GM_BULLPEN_ROLES: readonly GMBullpenRole[] = [
  "closer",
  "setup",
  "middle-relief",
  "long-relief",
  "specialist",
];

export function validateBullpenAssignments(
  universe: GMUniverse,
  teamId: number,
  assignments: readonly GMBullpenAssignment[]
): void {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown bullpen organization.");
  }

  const configuration =
    universe.teamLineupConfigurations?.find(
      entry => entry.teamId === teamId
    );

  const starters = new Set(
    configuration?.startingRotation ?? []
  );

  const playerIds = new Set<number>();
  const priorities = new Set<number>();

  let closers = 0;

  for (const assignment of assignments) {
    if (playerIds.has(assignment.playerId)) {
      throw new Error("Duplicate bullpen pitcher.");
    }

    if (
      !Number.isInteger(assignment.priority) ||
      assignment.priority < 1 ||
      priorities.has(assignment.priority)
    ) {
      throw new Error("Invalid or duplicate bullpen priority.");
    }

    if (!GM_BULLPEN_ROLES.includes(assignment.role)) {
      throw new Error("Invalid bullpen role.");
    }

    if (assignment.role === "closer") {
      closers++;

      if (closers > 1) {
        throw new Error("Only one designated closer is permitted.");
      }
    }

    if (starters.has(assignment.playerId)) {
      throw new Error(
        "Starting pitcher cannot also occupy a bullpen role."
      );
    }

    const player = universe.players.find(
      entry => entry.id === assignment.playerId
    );

    if (
      !player ||
      player.organizationId !== teamId ||
      !team.playerIds.includes(assignment.playerId)
    ) {
      throw new Error(
        "Pitcher does not belong to bullpen organization."
      );
    }

    if (
      player.rosterStatus !== "active" ||
      !player.onActiveRoster ||
      !player.onFortyMan
    ) {
      throw new Error("Pitcher is unavailable for bullpen duty.");
    }

    if (
      !["P", "SP", "RP", "CP"].includes(
        player.position.toUpperCase()
      )
    ) {
      throw new Error("Position player cannot occupy a bullpen role.");
    }

    playerIds.add(assignment.playerId);
    priorities.add(assignment.priority);
  }
}

export function updateTeamBullpen(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  assignments: readonly GMBullpenAssignment[]
): GMUniverse {
  if (humanTeamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's bullpen."
    );
  }

  const initialized =
    initializeTeamLineupConfigurations(universe);

  validateBullpenAssignments(
    initialized, teamId, assignments
  );

  const normalized = assignments
    .map(assignment => ({ ...assignment }))
    .sort((a, b) => a.priority - b.priority);

  return {
    ...initialized,
    teamLineupConfigurations:
      initialized.teamLineupConfigurations!.map(entry =>
        entry.teamId === teamId
          ? {
              ...entry,
              bullpen: normalized,
              pitchingManagement: "manual",
              updatedDate: universe.currentDate,
            }
          : entry
      ),
  };
}

export async function saveFranchiseBullpen(
  franchiseId: string,
  teamId: number,
  assignments: readonly GMBullpenAssignment[],
  expectedRevision: number
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (franchise.teamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's bullpen."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      updateTeamBullpen(
        universe,
        franchise.teamId,
        teamId,
        assignments
      ),
    expectedRevision
  );
}
