import type {
  GMPlayer,
  GMUniverse,
} from "./universeTypes";

import type {
  GMPlayerDevelopmentRecord,
  GMDevelopmentStage,
} from "./playerDevelopmentTypes";

export function getDevelopmentStage(
  age: number | null
): GMDevelopmentStage | null {
  if (age === null) return null;

  if (!Number.isFinite(age) || age <= 0) {
    throw new Error("Invalid player age.");
  }

  if (age <= 23) return "prospect";
  if (age <= 26) return "developing";
  if (age <= 31) return "prime";

  return "declining";
}

export function createPlayerDevelopmentRecord(
  player: GMPlayer,
  season: number
): GMPlayerDevelopmentRecord {
  if (
    !Number.isSafeInteger(player.id) ||
    player.id <= 0
  ) {
    throw new Error("Invalid development player ID.");
  }

  if (
    !Number.isSafeInteger(season) ||
    season < 1876
  ) {
    throw new Error("Invalid development season.");
  }

  const pitcher = ["P", "SP", "RP", "CP"]
    .includes(player.position.toUpperCase());

  return {
    playerId: player.id,
    role: pitcher ? "pitcher" : "hitter",
    stage: getDevelopmentStage(player.age),
    baselineTalent: null,
    currentTalent: null,
    potentialTalent: null,
    ratingSource: "unknown",
    initializedSeason: season,
    lastProcessedDate: null,
    careerPeakTalent: null,
  };
}

export function initializePlayerDevelopment(
  universe: GMUniverse
): GMUniverse {
  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (playerIds.has(player.id)) {
      throw new Error(
        "Duplicate development player ID."
      );
    }

    playerIds.add(player.id);
  }

  const existing = universe.playerDevelopment;

  const records = existing?.records ?? [];

  const recordedIds = new Set(
    records.map(record => record.playerId)
  );

  if (recordedIds.size !== records.length) {
    throw new Error(
      "Duplicate player development record."
    );
  }

  const additions = universe.players
    .filter(player => !recordedIds.has(player.id))
    .map(player =>
      createPlayerDevelopmentRecord(
        player,
        universe.season
      )
    );

  if (existing && additions.length === 0) {
    return universe;
  }

  return {
    ...universe,
    playerDevelopment: {
      modelVersion: 1,
      initializedDate:
        existing?.initializedDate ??
        universe.currentDate,
      lastProcessedDate:
        existing?.lastProcessedDate ?? null,
      records: [...records, ...additions],
      events: existing?.events ?? [],
    },
  };
}
