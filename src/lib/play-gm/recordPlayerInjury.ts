import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPlayerInjury,
} from "./playerHealthTypes";

import {
  initializePlayerHealth,
} from "./initializePlayerHealth";

export function getActivePlayerInjury(
  universe: GMUniverse,
  playerId: number
): GMPlayerInjury | null {
  return universe.playerHealth?.injuries.find(
    injury =>
      injury.playerId === playerId &&
      injury.status !== "recovered"
  ) ?? null;
}

export function isPlayerMedicallyAvailable(
  universe: GMUniverse,
  playerId: number
): boolean {
  const player = universe.players.find(
    player => player.id === playerId
  );

  if (!player) return false;

  return (
    player.rosterStatus !== "injured" &&
    getActivePlayerInjury(universe, playerId) === null
  );
}

function validDate(date: string): boolean {
  const parsed = new Date(date + "T00:00:00Z");

  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date;
}

export function recordPlayerInjury(
  universe: GMUniverse,
  injury: GMPlayerInjury
): GMUniverse {
  const current = initializePlayerHealth(universe);
  const health = current.playerHealth!;

  const player = current.players.find(
    player => player.id === injury.playerId
  );

  if (!player) {
    throw new Error("Unknown injured player.");
  }

  const team = current.teams.find(
    team => team.id === injury.teamIdAtInjury
  );

  if (
    !team ||
    player.organizationId !== team.id ||
    !team.playerIds.includes(player.id)
  ) {
    throw new Error("Invalid injury organization.");
  }

  if (
    ["injured", "free-agent", "designated-for-assignment"]
      .includes(player.rosterStatus)
  ) {
    throw new Error("Player is not eligible for a new injury.");
  }

  if (
    current.dfaRecords?.some(record =>
      record.playerId === player.id &&
      record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an unresolved DFA.");
  }

  if (
    !injury.id.trim() ||
    !injury.injuryName.trim() ||
    injury.status !== "active" ||
    injury.actualRecoveryDate !== null
  ) {
    throw new Error("Invalid new injury record.");
  }

  if (
    !validDate(injury.injuryDate) ||
    !validDate(injury.estimatedRecoveryDate) ||
    injury.injuryDate !== current.currentDate ||
    injury.estimatedRecoveryDate <= injury.injuryDate
  ) {
    throw new Error("Invalid injury timeline.");
  }

  if (
    health.injuries.some(row => row.id === injury.id)
  ) {
    throw new Error("Duplicate injury ID.");
  }

  if (getActivePlayerInjury(current, player.id)) {
    throw new Error("Player already has an active injury.");
  }

  return {
    ...current,
    players: current.players.map(row =>
      row.id === player.id
        ? {
            ...row,
            rosterStatus: "injured" as const,
          }
        : row
    ),
    playerHealth: {
      ...health,
      injuries: [
        ...health.injuries,
        structuredClone(injury),
      ],
    },
  };
}
