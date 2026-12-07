import type {
  GMGameType,
  GMScheduledGame,
} from "./gameSimulationTypes";

import type {
  GMGameBoxScore,
  GMBattingBoxScore,
  GMPitchingBoxScore,
} from "./buildGameBoxScore";

export type GMSeasonBattingStats =
  GMBattingBoxScore & {
    teamId: number;
    games: number;
  };

export type GMSeasonPitchingStats =
  GMPitchingBoxScore & {
    teamId: number;
    games: number;
  };

export type GMSeasonStatistics = {
  season: number;
  processedGameIds: string[];
  batting: Record<GMGameType, GMSeasonBattingStats[]>;
  pitching: Record<GMGameType, GMSeasonPitchingStats[]>;
};

export function createSeasonStatistics(
  season: number
): GMSeasonStatistics {
  if (!Number.isInteger(season) || season < 1900) {
    throw new Error("Invalid statistics season.");
  }

  return {
    season,
    processedGameIds: [],
    batting: {
      "spring-training": [],
      "regular-season": [],
      postseason: [],
    },
    pitching: {
      "spring-training": [],
      "regular-season": [],
      postseason: [],
    },
  };
}

function accumulateRows<
  T extends { playerId: number }
>(
  existing: (T & { teamId: number; games: number })[],
  incoming: readonly T[],
  teamId: number
): void {
  const seen = new Set<number>();

  for (const row of incoming) {
    if (
      !Number.isSafeInteger(row.playerId) ||
      row.playerId <= 0 ||
      seen.has(row.playerId)
    ) {
      throw new Error("Invalid box score player.");
    }

    seen.add(row.playerId);

    for (const [key, value] of Object.entries(row)) {
      if (key === "playerId") continue;

      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
      ) {
        throw new Error("Invalid statistical value.");
      }
    }

    const current = existing.find(
      player =>
        player.playerId === row.playerId &&
        player.teamId === teamId
    );

    if (!current) {
      existing.push({
        ...row,
        teamId,
        games: 1,
      });

      continue;
    }

    const target = current as unknown as Record<string, number>;

    for (const [key, value] of Object.entries(row)) {
      if (key === "playerId") continue;

      const updated = target[key] + Number(value);

      if (!Number.isSafeInteger(updated)) {
        throw new Error("Invalid accumulated statistic.");
      }

      target[key] = updated;
    }

    current.games++;
  }
}

export function accumulateSeasonStatistics(
  statistics: GMSeasonStatistics,
  game: GMScheduledGame,
  boxScore: GMGameBoxScore
): GMSeasonStatistics {
  if (
    game.season !== statistics.season ||
    game.id !== boxScore.gameId
  ) {
    throw new Error("Game statistics identifiers do not match.");
  }

  if (game.status !== "completed" || !game.result) {
    throw new Error("Only completed games count toward statistics.");
  }

  if (statistics.processedGameIds.includes(game.id)) {
    return statistics;
  }

  if (
    game.homeTeamId === game.awayTeamId ||
    !statistics.batting[game.gameType] ||
    !statistics.pitching[game.gameType]
  ) {
    throw new Error("Invalid statistics game.");
  }

  const homeRuns = boxScore.home.batting.reduce(
    (sum, row) => sum + row.runs, 0
  );

  const awayRuns = boxScore.away.batting.reduce(
    (sum, row) => sum + row.runs, 0
  );

  if (
    homeRuns !== game.result.homeRuns ||
    awayRuns !== game.result.awayRuns
  ) {
    throw new Error("Box score does not match final score.");
  }

  const next = structuredClone(statistics);

  for (const [teamId, box] of [
    [game.homeTeamId, boxScore.home],
    [game.awayTeamId, boxScore.away],
  ] as const) {
    accumulateRows(
      next.batting[game.gameType],
      box.batting,
      teamId
    );

    accumulateRows(
      next.pitching[game.gameType],
      box.pitching,
      teamId
    );
  }

  next.processedGameIds.push(game.id);

  return next;
}

export function calculateSeasonBattingRates(
  stats: GMBattingBoxScore
) {
  const average = stats.atBats > 0
    ? stats.hits / stats.atBats
    : null;

  const denominator =
    stats.atBats +
    stats.walks +
    stats.hitByPitch;

  const onBasePercentage = denominator > 0
    ? (
        stats.hits +
        stats.walks +
        stats.hitByPitch
      ) / denominator
    : null;

  const slugging = stats.atBats > 0
    ? stats.totalBases / stats.atBats
    : null;

  return {
    average,
    onBasePercentage,
    slugging,
    ops:
      onBasePercentage !== null &&
      slugging !== null
        ? onBasePercentage + slugging
        : null,
  };
}

export function calculateSeasonPitchingRates(
  stats: GMPitchingBoxScore
) {
  const innings = stats.outsRecorded / 3;

  return {
    inningsPitched:
      Math.floor(stats.outsRecorded / 3) +
      "." +
      stats.outsRecorded % 3,

    whip: innings > 0
      ? (stats.walksAllowed + stats.hitsAllowed) / innings
      : null,

    runsAllowedPerNine: innings > 0
      ? stats.runsAllowed * 9 / innings
      : null,

    strikeoutsPerNine: innings > 0
      ? stats.strikeouts * 9 / innings
      : null,

    walksPerNine: innings > 0
      ? stats.walksAllowed * 9 / innings
      : null,

    homeRunsPerNine: innings > 0
      ? stats.homeRunsAllowed * 9 / innings
      : null,
  };
}
