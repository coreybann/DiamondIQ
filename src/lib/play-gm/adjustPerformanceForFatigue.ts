import {
  validateOutcomeRates,
  type GMPerformanceProfile,
  type GMOutcomeRates,
  type GMPlateAppearanceOutcome,
} from "./playerPerformanceProfiles";

export type GMFatiguePerformanceRole =
  | "hitter"
  | "pitcher";

export function calculateFatiguePerformancePenalty(
  fatigue: number
): number {
  if (
    !Number.isFinite(fatigue) ||
    fatigue < 0 ||
    fatigue > 100
  ) {
    throw new Error("Invalid performance fatigue level.");
  }

  if (fatigue <= 20) {
    return 0;
  }

  const scaled = (fatigue - 20) / 80;

  return Math.pow(scaled, 1.5) * 0.25;
}

export function adjustPerformanceForFatigue(
  profile: GMPerformanceProfile,
  fatigue: number,
  role: GMFatiguePerformanceRole
): GMPerformanceProfile {
  if (role !== "hitter" && role !== "pitcher") {
    throw new Error("Invalid fatigue performance role.");
  }

  validateOutcomeRates(profile.rates);

  const penalty =
    calculateFatiguePerformancePenalty(fatigue);

  if (penalty === 0) {
    return profile;
  }

  const multipliers: GMOutcomeRates =
    role === "hitter"
      ? {
          strikeout: 1 + penalty * 0.8,
          walk: 1 - penalty * 0.35,
          "hit-by-pitch": 1,
          single: 1 - penalty * 0.5,
          double: 1 - penalty * 0.8,
          triple: 1 - penalty,
          "home-run": 1 - penalty,
          "ball-in-play-out": 1 + penalty * 0.3,
        }
      : {
          strikeout: 1 - penalty,
          walk: 1 + penalty,
          "hit-by-pitch": 1 + penalty * 0.5,
          single: 1 + penalty * 0.5,
          double: 1 + penalty * 0.8,
          triple: 1 + penalty * 0.8,
          "home-run": 1 + penalty * 1.2,
          "ball-in-play-out": 1 - penalty * 0.3,
        };

  const outcomes = Object.keys(
    profile.rates
  ) as GMPlateAppearanceOutcome[];

  const rates = { ...profile.rates };

  let total = 0;

  for (const outcome of outcomes) {
    rates[outcome] =
      profile.rates[outcome] *
      multipliers[outcome];

    total += rates[outcome];
  }

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Invalid adjusted performance rates.");
  }

  for (const outcome of outcomes) {
    rates[outcome] /= total;
  }

  validateOutcomeRates(rates);

  return {
    ...profile,
    rates,
  };
}
