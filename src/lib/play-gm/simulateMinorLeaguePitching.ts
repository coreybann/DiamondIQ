import type {
  GMMinorLeaguePitchingStats,
} from "./minorLeagueSimulationTypes";

import type {
  GMMinorLeaguePitchingProjection,
} from "./projectMinorLeaguePerformance";

import {
  createMinorLeagueRandom,
} from "./simulateMinorLeagueHitting";

export function createEmptyMinorLeaguePitchingStats():
  GMMinorLeaguePitchingStats {
  return {
    games: 0,
    gamesStarted: 0,
    outsRecorded: 0,
    battersFaced: 0,
    hitsAllowed: 0,
    runsAllowed: 0,
    earnedRuns: 0,
    walksAllowed: 0,
    strikeouts: 0,
    homeRunsAllowed: 0,
    hitBatters: 0,
  };
}

function poisson(
  mean: number,
  random: () => number
): number {
  if (mean <= 0) return 0;

  const threshold = Math.exp(-mean);
  let product = 1;
  let count = 0;

  do {
    count++;
    product *= random();
  } while (product > threshold);

  return count - 1;
}

export function simulateMinorLeaguePitching(
  projection: GMMinorLeaguePitchingProjection,
  outs: number,
  started: boolean,
  seed: string
): GMMinorLeaguePitchingStats {
  if (
    !Number.isSafeInteger(outs) ||
    outs < 0 ||
    outs > 27
  ) {
    throw new Error("Invalid daily pitching workload.");
  }

  for (const value of Object.values(projection)) {
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > 50
    ) {
      throw new Error("Invalid pitching projection.");
    }
  }

  if (
    projection.strikeoutsPerNine > 27 ||
    projection.homeRunsPerNine >
      projection.hitsPerNine
  ) {
    throw new Error("Impossible pitching projection.");
  }

  const stats =
    createEmptyMinorLeaguePitchingStats();

  if (outs === 0) return stats;

  const random = createMinorLeagueRandom(seed);

  const workload = outs / 27;

  stats.games = 1;
  stats.gamesStarted = started ? 1 : 0;
  stats.outsRecorded = outs;

  const strikeoutProbability =
    projection.strikeoutsPerNine / 27;

  for (let i = 0; i < outs; i++) {
    if (random() < strikeoutProbability) {
      stats.strikeouts++;
    }
  }

  stats.homeRunsAllowed = poisson(
    projection.homeRunsPerNine * workload,
    random
  );

  const otherHits = poisson(
    (
      projection.hitsPerNine -
      projection.homeRunsPerNine
    ) * workload,
    random
  );

  stats.hitsAllowed =
    stats.homeRunsAllowed + otherHits;

  stats.walksAllowed = poisson(
    projection.walksPerNine * workload,
    random
  );

  stats.hitBatters = poisson(
    0.35 * workload,
    random
  );

  const baserunners =
    stats.hitsAllowed +
    stats.walksAllowed +
    stats.hitBatters;

  const expectedBaserunners =
    projection.hitsPerNine +
    projection.walksPerNine +
    0.35 -
    projection.homeRunsPerNine;

  const scoringProbability =
    expectedBaserunners > 0
      ? Math.max(
          0,
          Math.min(
            1,
            (
              projection.earnedRunAverage -
              projection.homeRunsPerNine
            ) / expectedBaserunners
          )
        )
      : 0;

  stats.earnedRuns = stats.homeRunsAllowed;

  for (
    let i = 0;
    i < baserunners - stats.homeRunsAllowed;
    i++
  ) {
    if (random() < scoringProbability) {
      stats.earnedRuns++;
    }
  }

  const unearnedRuns = Math.min(
    baserunners - stats.earnedRuns,
    poisson(0.30 * workload, random)
  );

  stats.runsAllowed =
    stats.earnedRuns + unearnedRuns;

  stats.battersFaced =
    outs +
    stats.hitsAllowed +
    stats.walksAllowed +
    stats.hitBatters;

  return stats;
}

export function accumulateMinorLeaguePitchingStats(
  previous: GMMinorLeaguePitchingStats,
  daily: GMMinorLeaguePitchingStats
): GMMinorLeaguePitchingStats {
  const result =
    createEmptyMinorLeaguePitchingStats();

  for (
    const key of Object.keys(result) as
      (keyof GMMinorLeaguePitchingStats)[]
  ) {
    const a = previous[key];
    const b = daily[key];

    if (
      !Number.isSafeInteger(a) ||
      !Number.isSafeInteger(b) ||
      a < 0 ||
      b < 0 ||
      !Number.isSafeInteger(a + b)
    ) {
      throw new Error("Invalid pitching statistic.");
    }

    result[key] = a + b;
  }

  return result;
}

export function calculateMinorLeaguePitchingRates(
  stats: GMMinorLeaguePitchingStats
) {
  const outs = stats.outsRecorded;

  return {
    inningsPitched:
      Math.floor(outs / 3) + "." + (outs % 3),

    era:
      outs > 0
        ? stats.earnedRuns * 27 / outs
        : null,

    whip:
      outs > 0
        ? (
            stats.walksAllowed +
            stats.hitsAllowed
          ) * 3 / outs
        : null,

    strikeoutsPerNine:
      outs > 0
        ? stats.strikeouts * 27 / outs
        : null,

    walksPerNine:
      outs > 0
        ? stats.walksAllowed * 27 / outs
        : null,

    hitsPerNine:
      outs > 0
        ? stats.hitsAllowed * 27 / outs
        : null,

    homeRunsPerNine:
      outs > 0
        ? stats.homeRunsAllowed * 27 / outs
        : null,

    strikeoutRate:
      stats.battersFaced > 0
        ? stats.strikeouts / stats.battersFaced
        : null,

    walkRate:
      stats.battersFaced > 0
        ? stats.walksAllowed / stats.battersFaced
        : null,
  };
}
