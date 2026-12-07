import type {
  GMPerformanceProfile,
  GMOutcomeRates,
} from "./playerPerformanceProfiles";

import {
  validateOutcomeRates,
} from "./playerPerformanceProfiles";

import type {
  GMPlayerDevelopmentRecord,
} from "./playerDevelopmentTypes";

export function adjustPerformanceForDevelopment(
  profile: GMPerformanceProfile,
  record: GMPlayerDevelopmentRecord
): GMPerformanceProfile {
  if (profile.playerId !== record.playerId) {
    throw new Error("Development performance player mismatch.");
  }

  if (
    record.role !== "hitter" &&
    record.role !== "pitcher"
  ) {
    throw new Error("Invalid development performance role.");
  }

  validateOutcomeRates(profile.rates);

  const baseline = record.baselineTalent;
  const current = record.currentTalent;

  for (const value of [baseline, current]) {
    if (
      value !== null &&
      (
        !Number.isFinite(value) ||
        value < 20 ||
        value > 80
      )
    ) {
      throw new Error("Invalid development performance talent.");
    }
  }

  if (
    baseline === null ||
    current === null
  ) {
    return profile;
  }

  const referenceTalent =
    profile.source === "league-average"
      ? 50
      : baseline;

  const change = current - referenceTalent;

  if (change === 0) {
    return profile;
  }

  const effect = change / 30;

  const coefficients: GMOutcomeRates =
    record.role === "hitter"
      ? {
          strikeout: -0.30,
          walk: 0.25,
          "hit-by-pitch": 0,
          single: 0.20,
          double: 0.35,
          triple: 0.15,
          "home-run": 0.65,
          "ball-in-play-out": -0.15,
        }
      : {
          strikeout: 0.45,
          walk: -0.30,
          "hit-by-pitch": -0.10,
          single: -0.25,
          double: -0.35,
          triple: -0.20,
          "home-run": -0.50,
          "ball-in-play-out": 0.15,
        };

  const rates = { ...profile.rates };

  const outcomes =
    Object.keys(rates) as (keyof GMOutcomeRates)[];

  let total = 0;

  for (const outcome of outcomes) {
    rates[outcome] *= Math.exp(
      effect * coefficients[outcome]
    );

    total += rates[outcome];
  }

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Invalid adjusted performance total.");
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
