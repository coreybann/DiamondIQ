import type {
  GMMinorLeagueBattingStats,
} from "./minorLeagueSimulationTypes";

import type {
  GMMinorLeagueHittingProjection,
} from "./projectMinorLeaguePerformance";

export function createMinorLeagueRandom(
  seed: string
): () => number {
  let state = 2166136261;

  for (let i = 0; i < seed.length; i++) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }

  return () => {
    state = (
      Math.imul(state, 1664525) + 1013904223
    ) >>> 0;

    return state / 4294967296;
  };
}

export function createEmptyMinorLeagueBattingStats():
  GMMinorLeagueBattingStats {
  return {
    games: 0,
    plateAppearances: 0,
    atBats: 0,
    runs: 0,
    hits: 0,
    doubles: 0,
    triples: 0,
    homeRuns: 0,
    runsBattedIn: 0,
    walks: 0,
    strikeouts: 0,
    hitByPitch: 0,
    sacrificeFlies: 0,
    stolenBases: 0,
    caughtStealing: 0,
    totalBases: 0,
  };
}

export function simulateMinorLeagueHitting(
  projection: GMMinorLeagueHittingProjection,
  plateAppearances: number,
  seed: string
): GMMinorLeagueBattingStats {
  if (
    !Number.isSafeInteger(plateAppearances) ||
    plateAppearances < 0 ||
    plateAppearances > 12
  ) {
    throw new Error("Invalid daily plate appearances.");
  }

  for (const value of Object.values(projection)) {
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > 1
    ) {
      throw new Error("Invalid hitting projection.");
    }
  }

  const hitTypes =
    projection.homeRunRate +
    projection.doubleRate +
    projection.tripleRate;

  if (hitTypes > projection.battingAverage) {
    throw new Error("Invalid projected hit distribution.");
  }

  const hitByPitchRate = 0.009;
  const sacrificeFlyRate = 0.007;

  const atBatRate =
    1 -
    projection.walkRate -
    hitByPitchRate -
    sacrificeFlyRate;

  if (
    atBatRate <= 0 ||
    projection.strikeoutRate +
      atBatRate * projection.battingAverage >
      atBatRate
  ) {
    throw new Error("Invalid plate appearance distribution.");
  }

  const stats = createEmptyMinorLeagueBattingStats();

  if (plateAppearances === 0) return stats;

  const random = createMinorLeagueRandom(seed);

  stats.games = 1;
  stats.plateAppearances = plateAppearances;

  for (let i = 0; i < plateAppearances; i++) {
    const roll = random();

    if (roll < projection.walkRate) {
      stats.walks++;

      if (random() < 0.25) stats.runs++;

      if (random() < projection.stolenBaseRate) {
        if (random() < 0.78) stats.stolenBases++;
        else stats.caughtStealing++;
      }

      continue;
    }

    if (
      roll <
      projection.walkRate + hitByPitchRate
    ) {
      stats.hitByPitch++;

      if (random() < 0.25) stats.runs++;

      continue;
    }

    if (
      roll <
      projection.walkRate +
      hitByPitchRate +
      sacrificeFlyRate
    ) {
      stats.sacrificeFlies++;
      stats.runsBattedIn++;
      continue;
    }

    stats.atBats++;

    const outcome = random();

    const strikeoutProbability =
      projection.strikeoutRate / atBatRate;

    if (outcome < strikeoutProbability) {
      stats.strikeouts++;
      continue;
    }

    if (
      outcome >=
      strikeoutProbability +
      projection.battingAverage
    ) {
      if (random() < 0.035) {
        stats.runsBattedIn++;
      }

      continue;
    }

    stats.hits++;

    const hitRoll =
      random() * projection.battingAverage;

    if (hitRoll < projection.homeRunRate) {
      stats.homeRuns++;
      stats.totalBases += 4;
      stats.runs++;

      stats.runsBattedIn +=
        1 +
        (random() < 0.30 ? 1 : 0) +
        (random() < 0.12 ? 1 : 0) +
        (random() < 0.04 ? 1 : 0);

      continue;
    }

    let bases = 1;

    if (
      hitRoll <
      projection.homeRunRate +
      projection.tripleRate
    ) {
      stats.triples++;
      bases = 3;
    } else if (
      hitRoll <
      projection.homeRunRate +
      projection.tripleRate +
      projection.doubleRate
    ) {
      stats.doubles++;
      bases = 2;
    }

    stats.totalBases += bases;

    if (
      random() <
      (bases === 3 ? 0.65 : bases === 2 ? 0.45 : 0.28)
    ) {
      stats.runs++;
    }

    if (
      random() <
      (bases >= 2 ? 0.45 : 0.25)
    ) {
      stats.runsBattedIn++;

      if (random() < 0.15) {
        stats.runsBattedIn++;
      }
    }

    if (
      bases === 1 &&
      random() < projection.stolenBaseRate
    ) {
      if (random() < 0.78) stats.stolenBases++;
      else stats.caughtStealing++;
    }
  }

  return stats;
}

export function accumulateMinorLeagueBattingStats(
  previous: GMMinorLeagueBattingStats,
  daily: GMMinorLeagueBattingStats
): GMMinorLeagueBattingStats {
  const result = createEmptyMinorLeagueBattingStats();

  for (
    const key of Object.keys(result) as
      (keyof GMMinorLeagueBattingStats)[]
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
      throw new Error("Invalid batting statistic.");
    }

    result[key] = a + b;
  }

  return result;
}

export function calculateMinorLeagueBattingRates(
  stats: GMMinorLeagueBattingStats
) {
  const obpDenominator =
    stats.atBats +
    stats.walks +
    stats.hitByPitch +
    stats.sacrificeFlies;

  const avg = stats.atBats > 0
    ? stats.hits / stats.atBats
    : null;

  const obp = obpDenominator > 0
    ? (
        stats.hits +
        stats.walks +
        stats.hitByPitch
      ) / obpDenominator
    : null;

  const slg = stats.atBats > 0
    ? stats.totalBases / stats.atBats
    : null;

  return {
    avg,
    obp,
    slg,
    ops:
      obp !== null && slg !== null
        ? obp + slg
        : null,
    iso:
      avg !== null && slg !== null
        ? slg - avg
        : null,
    walkRate:
      stats.plateAppearances > 0
        ? stats.walks / stats.plateAppearances
        : null,
    strikeoutRate:
      stats.plateAppearances > 0
        ? stats.strikeouts / stats.plateAppearances
        : null,
  };
}
