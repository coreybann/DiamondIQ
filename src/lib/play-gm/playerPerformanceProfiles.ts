export type GMPlateAppearanceOutcome =
  | "strikeout"
  | "walk"
  | "hit-by-pitch"
  | "single"
  | "double"
  | "triple"
  | "home-run"
  | "ball-in-play-out";

export type GMOutcomeRates = Record<
  GMPlateAppearanceOutcome,
  number
>;

export type GMPerformanceProfile = {
  playerId: number;
  sampleSize: number;
  rates: GMOutcomeRates;
  source: "observed" | "regressed" | "league-average";
};

export type GMPerformanceCounts = {
  plateAppearances: number;
  strikeouts: number;
  walks: number;
  hitByPitch: number;
  hits: number;
  doubles: number;
  triples: number;
  homeRuns: number;
};

export const LEAGUE_AVERAGE_RATES: Readonly<GMOutcomeRates> =
  Object.freeze({
    strikeout: 0.225,
    walk: 0.085,
    "hit-by-pitch": 0.011,
    single: 0.145,
    double: 0.043,
    triple: 0.004,
    "home-run": 0.030,
    "ball-in-play-out": 0.457,
  });

export function validateOutcomeRates(
  rates: GMOutcomeRates
): void {
  let total = 0;

  for (const key of Object.keys(
    LEAGUE_AVERAGE_RATES
  ) as GMPlateAppearanceOutcome[]) {
    const value = rates[key];

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > 1
    ) {
      throw new Error("Invalid outcome rate: " + key);
    }

    total += value;
  }

  if (Math.abs(total - 1) > 0.000001) {
    throw new Error("Outcome rates must sum to one.");
  }
}

export function buildPerformanceProfile(
  playerId: number,
  counts: GMPerformanceCounts | null,
  priorSampleSize = 200
): GMPerformanceProfile {
  if (!Number.isSafeInteger(playerId) || playerId <= 0) {
    throw new Error("Invalid player ID.");
  }

  if (
    !Number.isFinite(priorSampleSize) ||
    priorSampleSize < 0
  ) {
    throw new Error("Invalid regression sample size.");
  }

  if (counts) {
    for (const value of Object.values(counts)) {
      if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error("Invalid performance count.");
      }
    }
  }

  if (!counts || counts.plateAppearances === 0) {
    if (
      counts &&
      Object.values(counts).some(value => value !== 0)
    ) {
      throw new Error("Invalid empty performance sample.");
    }

    return {
      playerId,
      sampleSize: 0,
      rates: { ...LEAGUE_AVERAGE_RATES },
      source: "league-average",
    };
  }

  const singles =
    counts.hits -
    counts.doubles -
    counts.triples -
    counts.homeRuns;

  const remaining =
    counts.plateAppearances -
    counts.strikeouts -
    counts.walks -
    counts.hitByPitch -
    counts.hits;

  if (singles < 0 || remaining < 0) {
    throw new Error("Inconsistent performance counts.");
  }

  const outcomes: GMOutcomeRates = {
    strikeout: counts.strikeouts,
    walk: counts.walks,
    "hit-by-pitch": counts.hitByPitch,
    single: singles,
    double: counts.doubles,
    triple: counts.triples,
    "home-run": counts.homeRuns,
    "ball-in-play-out": remaining,
  };

  const denominator =
    counts.plateAppearances + priorSampleSize;

  const rates = {} as GMOutcomeRates;

  for (const key of Object.keys(
    outcomes
  ) as GMPlateAppearanceOutcome[]) {
    rates[key] = (
      outcomes[key] +
      LEAGUE_AVERAGE_RATES[key] * priorSampleSize
    ) / denominator;
  }

  validateOutcomeRates(rates);

  return {
    playerId,
    sampleSize: counts.plateAppearances,
    rates,
    source: priorSampleSize > 0
      ? "regressed"
      : "observed",
  };
}
