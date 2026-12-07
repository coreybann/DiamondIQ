import type {
  GMPerformanceProfile,
  GMOutcomeRates,
} from "./playerPerformanceProfiles";

import {
  LEAGUE_AVERAGE_RATES,
  validateOutcomeRates,
} from "./playerPerformanceProfiles";

import type {
  GMDevelopmentRole,
} from "./playerDevelopmentTypes";

export type GMBaselineTalentEvaluation = {
  playerId: number;
  role: GMDevelopmentRole;
  talent: number;
  productionIndex: number;
  sampleSize: number;
  source: "observed" | "projected" | "simulated";
};

function weightedProduction(
  rates: Readonly<GMOutcomeRates>
): number {
  return (
    rates.walk * 0.69 +
    rates["hit-by-pitch"] * 0.72 +
    rates.single * 0.88 +
    rates.double * 1.25 +
    rates.triple * 1.58 +
    rates["home-run"] * 2.01
  );
}

export function clampTalentRating(
  value: number
): number {
  if (!Number.isFinite(value)) {
    throw new Error("Invalid talent rating.");
  }

  return Math.round(
    Math.max(20, Math.min(80, value)) * 10
  ) / 10;
}

export function evaluateBaselineTalent(
  profile: GMPerformanceProfile,
  role: GMDevelopmentRole
): GMBaselineTalentEvaluation {
  if (
    !Number.isSafeInteger(profile.playerId) ||
    profile.playerId <= 0
  ) {
    throw new Error("Invalid talent player ID.");
  }

  if (
    !Number.isSafeInteger(profile.sampleSize) ||
    profile.sampleSize < 0
  ) {
    throw new Error("Invalid talent sample size.");
  }

  if (role !== "hitter" && role !== "pitcher") {
    throw new Error("Invalid development role.");
  }

  validateOutcomeRates(profile.rates);

  const leagueProduction =
    weightedProduction(LEAGUE_AVERAGE_RATES);

  const playerProduction =
    weightedProduction(profile.rates);

  let productionIndex: number;

  if (role === "hitter") {
    productionIndex =
      playerProduction / leagueProduction * 100;
  } else {
    const productionPrevention =
      (leagueProduction - playerProduction) /
      leagueProduction;

    const strikeoutAdvantage =
      (
        profile.rates.strikeout -
        LEAGUE_AVERAGE_RATES.strikeout
      ) / LEAGUE_AVERAGE_RATES.strikeout;

    productionIndex =
      100 +
      productionPrevention * 85 +
      strikeoutAdvantage * 15;
  }

  const talent = clampTalentRating(
    50 + (productionIndex - 100) * 0.6
  );

  const source =
    profile.source === "observed"
      ? "observed"
      : profile.source === "regressed"
        ? "projected"
        : "simulated";

  return {
    playerId: profile.playerId,
    role,
    talent,
    productionIndex:
      Math.round(productionIndex * 100) / 100,
    sampleSize: profile.sampleSize,
    source,
  };
}
