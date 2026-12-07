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
  adjustPerformanceForDevelopment,
} from "./adjustPerformanceForDevelopment";

export function applySimulationDevelopment(
  universe: GMUniverse,
  profiles: GMLeaguePerformanceProfiles
): GMLeaguePerformanceProfiles {
  if (!universe.playerDevelopment) {
    return profiles;
  }

  const hitting = new Map(profiles.hitting);
  const pitching = new Map(profiles.pitching);

  const playerIds = new Set(
    universe.players.map(player => player.id)
  );

  const processed = new Set<number>();

  for (
    const record of
    universe.playerDevelopment.records
  ) {
    if (processed.has(record.playerId)) {
      throw new Error("Duplicate player development record.");
    }

    processed.add(record.playerId);

    if (
      !playerIds.has(record.playerId) ||
      record.currentTalent === null ||
      record.baselineTalent === null
    ) {
      continue;
    }

    const group =
      record.role === "pitcher"
        ? "pitching"
        : "hitting";

    const profile =
      getSimulationPerformanceProfile(
        profiles,
        record.playerId,
        group
      );

    const adjusted =
      adjustPerformanceForDevelopment(
        profile,
        record
      );

    const target =
      group === "pitching"
        ? pitching
        : hitting;

    target.set(record.playerId, adjusted);
  }

  return {
    ...profiles,
    hitting,
    pitching,
  };
}
