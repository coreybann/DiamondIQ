import type {
  GMUniverse,
} from "./universeTypes";

export function initializeSeasonHistory(
  universe: GMUniverse
): GMUniverse {
  if (
    !Number.isSafeInteger(universe.season) ||
    universe.season < 1876 ||
    universe.season > 9999
  ) {
    throw new Error("Invalid franchise season.");
  }

  const date = universe.currentDate;

  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
    throw new Error("Invalid season history date.");
  }

  const parsed = new Date(
    `${date}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid season history date.");
  }

  const existing = universe.seasonHistory;

  if (existing) {
    if (existing.modelVersion !== 1) {
      throw new Error("Unsupported season history version.");
    }

    const seasons = new Set<number>();

    for (const archive of existing.archives) {
      if (
        archive.modelVersion !== 1 ||
        !Number.isSafeInteger(archive.season) ||
        archive.season < 1876 ||
        archive.season > universe.season
      ) {
        throw new Error("Invalid archived season.");
      }

      if (seasons.has(archive.season)) {
        throw new Error("Duplicate archived season.");
      }

      seasons.add(archive.season);
    }

    return universe;
  }

  return {
    ...universe,
    seasonHistory: {
      modelVersion: 1,
      initializedDate: date,
      archives: [],
    },
  };
}
