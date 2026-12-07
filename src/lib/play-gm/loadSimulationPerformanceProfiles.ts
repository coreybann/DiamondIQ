import {
  buildPerformanceProfile,
  type GMPerformanceProfile,
  type GMPerformanceCounts,
} from "./playerPerformanceProfiles";

export type GMLeaguePerformanceProfiles = {
  sourceSeason: number;
  hitting: Map<number, GMPerformanceProfile>;
  pitching: Map<number, GMPerformanceProfile>;
};

type MLBStatSplit = {
  player: { id: number };
  stat: Record<string, unknown>;
};

export function parsePerformanceCounts(
  stat: Record<string, unknown>,
  group: "hitting" | "pitching"
): GMPerformanceCounts {
  function read(key: string): number {
    const value = stat[key];

    if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      throw new Error("Missing or invalid statistic: " + key);
    }

    return value;
  }

  return {
    plateAppearances: read(
      group === "hitting"
        ? "plateAppearances"
        : "battersFaced"
    ),
    strikeouts: read("strikeOuts"),
    walks: read("baseOnBalls"),
    hitByPitch: read(
      group === "hitting"
        ? "hitByPitch"
        : "hitBatsmen"
    ),
    hits: read("hits"),
    doubles: read("doubles"),
    triples: read("triples"),
    homeRuns: read("homeRuns"),
  };
}

async function loadGroup(
  season: number,
  group: "hitting" | "pitching"
): Promise<Map<number, GMPerformanceProfile>> {
  const profiles = new Map<number, GMPerformanceProfile>();

  const limit = 1000;

  for (let offset = 0; offset < 10000; offset += limit) {
    const url = new URL(
      "https://statsapi.mlb.com/api/v1/stats"
    );

    url.searchParams.set("stats", "season");
    url.searchParams.set("group", group);
    url.searchParams.set("sportIds", "1");
    url.searchParams.set("season", String(season));
    url.searchParams.set("gameType", "R");
    url.searchParams.set("playerPool", "ALL");
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error(
        "MLB performance request failed: " +
        response.status
      );
    }

    const data = await response.json();

    const splits: MLBStatSplit[] =
      data.stats?.[0]?.splits;

    if (!Array.isArray(splits)) {
      throw new Error("Invalid MLB statistics response.");
    }

    for (const split of splits) {
      const playerId = split.player.id;

      if (profiles.has(playerId)) {
        throw new Error(
          "Duplicate player statistics: " + playerId
        );
      }

      const counts = parsePerformanceCounts(
        split.stat, group
      );

      profiles.set(
        playerId,
        buildPerformanceProfile(playerId, counts)
      );
    }

    if (splits.length < limit) {
      if (profiles.size === 0) {
        throw new Error(
          "No MLB performance data available."
        );
      }

      return profiles;
    }
  }

  throw new Error("Statistics pagination limit exceeded.");
}

export async function loadSimulationPerformanceProfiles(
  sourceSeason: number
): Promise<GMLeaguePerformanceProfiles> {
  if (
    !Number.isInteger(sourceSeason) ||
    sourceSeason < 1900 ||
    sourceSeason > 2200
  ) {
    throw new Error("Invalid performance source season.");
  }

  const [hitting, pitching] = await Promise.all([
    loadGroup(sourceSeason, "hitting"),
    loadGroup(sourceSeason, "pitching"),
  ]);

  return {
    sourceSeason,
    hitting,
    pitching,
  };
}

export function getSimulationPerformanceProfile(
  profiles: GMLeaguePerformanceProfiles,
  playerId: number,
  group: "hitting" | "pitching"
): GMPerformanceProfile {
  return profiles[group].get(playerId) ??
    buildPerformanceProfile(playerId, null);
}
