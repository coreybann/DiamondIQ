import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPlayerFatigue,
} from "./playerHealthTypes";

export function createPlayerFatigue(
  playerId: number
): GMPlayerFatigue {
  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player fatigue ID.");
  }

  return {
    playerId,
    fatigue: 0,
    consecutiveGamesPlayed: 0,
    consecutiveDaysRested: 0,
    lastGameDate: null,
    lastRecoveryDate: null,
    recentPlateAppearances: 0,
    recentPitchingOuts: 0,
    recentBattersFaced: 0,
  };
}

export function initializePlayerHealth(
  universe: GMUniverse
): GMUniverse {
  if (universe.playerHealth) {
    return universe;
  }

  const playerIds = universe.players.map(
    player => player.id
  );

  if (
    new Set(playerIds).size !== playerIds.length
  ) {
    throw new Error(
      "Duplicate player IDs in health initialization."
    );
  }

  return {
    ...universe,
    playerHealth: {
      modelVersion: 1,
      initializedDate: universe.currentDate,
      lastProcessedDate: null,
      injuries: [],
      injuredListRecords: [],
      fatigue: playerIds.map(createPlayerFatigue),
    },
  };
}
