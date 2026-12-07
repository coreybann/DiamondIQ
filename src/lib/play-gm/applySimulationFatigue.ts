import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  getSimulationPerformanceProfile,
} from "./loadSimulationPerformanceProfiles";

import {
  adjustPerformanceForFatigue,
} from "./adjustPerformanceForFatigue";

export function applySimulationFatigue(
  universe: GMUniverse,
  profiles: GMLeaguePerformanceProfiles
): GMLeaguePerformanceProfiles {
  if (!universe.playerHealth) {
    return profiles;
  }

  const hitting = new Map(profiles.hitting);
  const pitching = new Map(profiles.pitching);

  const seen = new Set<number>();

  for (const record of universe.playerHealth.fatigue) {
    if (seen.has(record.playerId)) {
      throw new Error("Duplicate player fatigue record.");
    }

    seen.add(record.playerId);

    if (
      !Number.isFinite(record.fatigue) ||
      record.fatigue < 0 ||
      record.fatigue > 100
    ) {
      throw new Error("Invalid player fatigue.");
    }

    if (record.fatigue <= 20) {
      continue;
    }

    const hitter = getSimulationPerformanceProfile(
      profiles,
      record.playerId,
      "hitting"
    );

    const pitcher = getSimulationPerformanceProfile(
      profiles,
      record.playerId,
      "pitching"
    );

    hitting.set(
      record.playerId,
      adjustPerformanceForFatigue(
        hitter,
        record.fatigue,
        "hitter"
      )
    );

    pitching.set(
      record.playerId,
      adjustPerformanceForFatigue(
        pitcher,
        record.fatigue,
        "pitcher"
      )
    );
  }

  return {
    ...profiles,
    hitting,
    pitching,
  };
}
