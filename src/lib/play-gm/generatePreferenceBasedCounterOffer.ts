import { evaluatePlayerContractPreference } from "./evaluatePlayerContractPreference";

type PreferenceInput = Parameters<
  typeof evaluatePlayerContractPreference
>[0];

export type PreferenceBasedCounterOfferInput = {
  currentPreference: PreferenceInput;
  preferredCompetingScore: number;
  maximumAnnualSalaryMillions: number;
  biddingMultiplier: number;
};

export function generatePreferenceBasedCounterOffer(
  input: PreferenceBasedCounterOfferInput
) {
  const {
    currentPreference,
    preferredCompetingScore,
    maximumAnnualSalaryMillions,
    biddingMultiplier,
  } = input;

  if (
    !Number.isFinite(preferredCompetingScore) ||
    preferredCompetingScore < 0 ||
    preferredCompetingScore > 100 ||
    !Number.isFinite(maximumAnnualSalaryMillions) ||
    maximumAnnualSalaryMillions <= 0 ||
    !Number.isFinite(biddingMultiplier) ||
    biddingMultiplier < 1.005 ||
    biddingMultiplier > 1.035
  ) {
    throw new Error(
      "Invalid preference-based counteroffer input."
    );
  }

  const current = evaluatePlayerContractPreference(
    currentPreference
  );

  const currentSalary =
    currentPreference.annualSalaryMillions;

  const maximumUnits = Math.floor(
    maximumAnnualSalaryMillions * 1000 + 1e-8
  );

  const minimumUnits = Math.max(
    Math.floor(currentSalary * 1000) + 1,
    Math.ceil(
      currentSalary * biddingMultiplier * 1000 - 1e-8
    )
  );

  function scoreAt(units: number): number {
    return evaluatePlayerContractPreference({
      ...currentPreference,
      annualSalaryMillions: units / 1000,
    }).overallScore;
  }

  const maximumPreferenceScore =
    maximumUnits / 1000 > currentSalary
      ? scoreAt(maximumUnits)
      : current.overallScore;

  let proposedSalary = currentSalary;
  let proposedScore = current.overallScore;
  let shouldCounter = false;
  let reason = "";

  if (
    current.overallScore > preferredCompetingScore
  ) {
    reason = "Current offer is already preferred.";
  } else if (minimumUnits > maximumUnits) {
    reason = "Required bidding increase exceeds financial limit.";
  } else if (
    maximumPreferenceScore <= preferredCompetingScore
  ) {
    reason = "Competing preference cannot be exceeded within bidding limit.";
  } else {
    let low = minimumUnits;
    let high = maximumUnits;

    while (low < high) {
      const middle = Math.floor((low + high) / 2);

      if (scoreAt(middle) > preferredCompetingScore) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }

    proposedSalary = low / 1000;
    proposedScore = scoreAt(low);
    shouldCounter = true;

    reason = "Preference-based competitive counteroffer.";
  }

  return {
    shouldCounter,
    annualSalaryMillions: proposedSalary,
    currentPreferenceScore: current.overallScore,
    proposedPreferenceScore: proposedScore,
    preferredCompetingScore,
    maximumPreferenceScore,
    maximumAnnualSalaryMillions,
    preferenceImprovement: Number(
      (proposedScore - current.overallScore).toFixed(3)
    ),
    reason,
  };
}
