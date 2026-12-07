import type { GMUniverse } from "./universeTypes";

import type {
  GMRuleFiveEligibilityRecord,
} from "./ruleFiveDraftTypes";

import {
  evaluateRuleFiveEligibility,
} from "./evaluateRuleFiveEligibility";

export type GMRuleFivePlayerPool = {
  teamId: number;
  protectedPlayers: GMRuleFiveEligibilityRecord[];
  exposedPlayers: GMRuleFiveEligibilityRecord[];
  ineligiblePlayers: GMRuleFiveEligibilityRecord[];
  unknownServicePlayers: GMRuleFiveEligibilityRecord[];
};

export function buildRuleFiveOrganizationPool(
  universe: GMUniverse,
  teamId: number
): GMRuleFivePlayerPool {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Organization not found.");
  }

  const pool: GMRuleFivePlayerPool = {
    teamId,
    protectedPlayers: [],
    exposedPlayers: [],
    ineligiblePlayers: [],
    unknownServicePlayers: [],
  };

  const processed = new Set<number>();

  for (const playerId of team.playerIds) {
    if (processed.has(playerId)) {
      throw new Error("Duplicate organization player.");
    }

    processed.add(playerId);

    const player = universe.players.find(
      entry => entry.id === playerId
    );

    if (!player || player.organizationId !== teamId) {
      throw new Error("Invalid organization player ownership.");
    }

    const result = evaluateRuleFiveEligibility(
      universe,
      teamId,
      playerId
    );

    if (result.protected) {
      pool.protectedPlayers.push(result);
      continue;
    }

    if (result.eligible) {
      pool.exposedPlayers.push(result);
      continue;
    }

    const unknownService =
      result.reason ===
        "Professional service information unavailable." ||
      result.reason ===
        "Professional service information incomplete." ||
      result.reason ===
        "Conflicting professional service records." ||
      result.reason ===
        "Invalid professional service information.";

    if (unknownService) {
      pool.unknownServicePlayers.push(result);
    } else {
      pool.ineligiblePlayers.push(result);
    }
  }

  const groups = [
    pool.protectedPlayers,
    pool.exposedPlayers,
    pool.ineligiblePlayers,
    pool.unknownServicePlayers,
  ];

  for (const group of groups) {
    group.sort((a, b) => a.playerId - b.playerId);
  }

  return pool;
}

export function buildRuleFiveLeaguePools(
  universe: GMUniverse
): GMRuleFivePlayerPool[] {
  if (
    universe.teams.length !== 30 ||
    new Set(
      universe.teams.map(team => team.id)
    ).size !== 30
  ) {
    throw new Error("Invalid MLB organization structure.");
  }

  const assigned = new Set<number>();

  for (const team of universe.teams) {
    for (const playerId of team.playerIds) {
      if (assigned.has(playerId)) {
        throw new Error(
          "Player assigned to multiple organization entries."
        );
      }

      assigned.add(playerId);
    }
  }

  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (playerIds.has(player.id)) {
      throw new Error("Duplicate universe player.");
    }

    playerIds.add(player.id);

    if (
      player.organizationId !== null &&
      !assigned.has(player.id)
    ) {
      throw new Error(
        "Owned player missing from organization roster."
      );
    }
  }

  return universe.teams
    .slice()
    .sort((a, b) => a.id - b.id)
    .map(team =>
      buildRuleFiveOrganizationPool(
        universe,
        team.id
      )
    );
}

export function getRuleFiveAvailablePlayers(
  universe: GMUniverse,
  selectingTeamId: number
): GMRuleFiveEligibilityRecord[] {
  if (!universe.teams.some(
    team => team.id === selectingTeamId
  )) {
    throw new Error("Selecting organization not found.");
  }

  return buildRuleFiveLeaguePools(universe)
    .filter(pool => pool.teamId !== selectingTeamId)
    .flatMap(pool => pool.exposedPlayers)
    .sort((a, b) => a.playerId - b.playerId);
}
