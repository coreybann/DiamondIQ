import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerCareerRecord,
  GMPlayerCareerHistory,
} from "./playerCareerHistoryTypes";

export function createPlayerCareerRecord(
  player: GMPlayer,
  currentDate: string
): GMPlayerCareerRecord {
  return {
    identity: {
      playerId: player.id,
      name: player.name,
      position: player.position,
      bats: player.bats,
      throws: player.throws,
    },
    firstTrackedDate: currentDate,
    lastUpdatedDate: currentDate,
    status: "active",
    debutDate: null,
    retirementDate: null,
    seasons: [],
    organizations:
      player.organizationId === null
        ? []
        : [{
            teamId: player.organizationId,
            joinedDate: null,
            departedDate: null,
            source: "simulated",
          }],
    transactions: [],
    contracts: [],
    earnings: [],
    milestones: [],
  };
}

export function initializePlayerCareerHistory(
  universe: GMUniverse
): GMUniverse {
  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (
      !Number.isSafeInteger(player.id) ||
      player.id <= 0 ||
      playerIds.has(player.id)
    ) {
      throw new Error("Invalid or duplicate career player ID.");
    }

    playerIds.add(player.id);

    if (
      player.organizationId !== null &&
      !universe.teams.some(
        team => team.id === player.organizationId
      )
    ) {
      throw new Error("Unknown career player organization.");
    }
  }

  const existing = universe.playerCareerHistory;

  if (existing && existing.modelVersion !== 1) {
    throw new Error("Unsupported career history version.");
  }

  const recordedIds = new Set<number>();

  for (const record of existing?.players ?? []) {
    const playerId = record.identity.playerId;

    if (
      !Number.isSafeInteger(playerId) ||
      playerId <= 0 ||
      recordedIds.has(playerId)
    ) {
      throw new Error("Invalid or duplicate career record.");
    }

    recordedIds.add(playerId);

    if (
      record.status === "retired" &&
      playerIds.has(playerId)
    ) {
      throw new Error(
        "Retired player ID conflicts with an active player."
      );
    }
  }

  const missingPlayers = universe.players
    .filter(player => !recordedIds.has(player.id))
    .sort((a, b) => a.id - b.id);

  if (existing && missingPlayers.length === 0) {
    return universe;
  }

  const updated = structuredClone(universe);

  const history: GMPlayerCareerHistory =
    updated.playerCareerHistory ?? {
      modelVersion: 1,
      initializedDate: updated.currentDate,
      lastUpdatedDate: updated.currentDate,
      players: [],
    };

  for (const player of missingPlayers) {
    history.players.push(
      createPlayerCareerRecord(
        player,
        updated.currentDate
      )
    );
  }

  history.lastUpdatedDate = updated.currentDate;

  updated.playerCareerHistory = history;

  return updated;
}

export function getPlayerCareerRecord(
  universe: GMUniverse,
  playerId: number
): GMPlayerCareerRecord | null {
  const record = universe.playerCareerHistory?.players.find(
    entry => entry.identity.playerId === playerId
  );

  return record ? structuredClone(record) : null;
}
