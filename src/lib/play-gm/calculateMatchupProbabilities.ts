import {
  LEAGUE_AVERAGE_RATES,
  validateOutcomeRates,
  type GMOutcomeRates,
  type GMPerformanceProfile,
  type GMPlateAppearanceOutcome,
} from "./playerPerformanceProfiles";

import {
  sampleWeightedOutcome,
  type GMSimulationRandom,
} from "./simulationRandom";

export function calculateMatchupProbabilities(
  hitter: GMPerformanceProfile,
  pitcher: GMPerformanceProfile,
  leagueRates: GMOutcomeRates = {
    ...LEAGUE_AVERAGE_RATES,
  }
): GMOutcomeRates {
  validateOutcomeRates(hitter.rates);
  validateOutcomeRates(pitcher.rates);
  validateOutcomeRates(leagueRates);

  const outcomes = Object.keys(
    LEAGUE_AVERAGE_RATES
  ) as GMPlateAppearanceOutcome[];

  const weights = {} as GMOutcomeRates;

  let total = 0;

  for (const outcome of outcomes) {
    const baseline = leagueRates[outcome];

    if (baseline <= 0) {
      throw new Error(
        "Matchup baseline must be positive."
      );
    }

    const weight =
      hitter.rates[outcome] *
      pitcher.rates[outcome] /
      baseline;

    weights[outcome] = weight;
    total += weight;
  }

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Invalid matchup probability total.");
  }

  const probabilities = {} as GMOutcomeRates;

  for (const outcome of outcomes) {
    probabilities[outcome] =
      weights[outcome] / total;
  }

  validateOutcomeRates(probabilities);

  return probabilities;
}

export function simulatePlateAppearance(
  hitter: GMPerformanceProfile,
  pitcher: GMPerformanceProfile,
  random: GMSimulationRandom
): GMPlateAppearanceOutcome {
  const probabilities =
    calculateMatchupProbabilities(hitter, pitcher);

  const outcomes = Object.keys(
    probabilities
  ) as GMPlateAppearanceOutcome[];

  return sampleWeightedOutcome(
    outcomes.map(outcome => ({
      value: outcome,
      weight: probabilities[outcome],
    })),
    random
  );
}
