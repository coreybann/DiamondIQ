import { evaluatePlayerContractPreference } from "./evaluatePlayerContractPreference";

type PreferenceInput = Parameters<
  typeof evaluatePlayerContractPreference
>[0];

export type PlayerSalaryDemandInput = {
  currentPreference: PreferenceInput;
  requiredPreferenceScore: number;
  maximumAnnualSalaryMillions: number;
};

export function generatePlayerSalaryDemand(
  input: PlayerSalaryDemandInput
) {
  const {
    currentPreference,
    requiredPreferenceScore,
    maximumAnnualSalaryMillions,
  } = input;

  if (
    !Number.isFinite(requiredPreferenceScore) ||
    requiredPreferenceScore < 0 ||
    requiredPreferenceScore > 100
  ) {
    throw new Error("Invalid required preference score.");
  }

  if (
    !Number.isFinite(maximumAnnualSalaryMillions) ||
    maximumAnnualSalaryMillions <= 0 ||
    maximumAnnualSalaryMillions > 100
  ) {
    throw new Error("Invalid maximum annual salary.");
  }

  const currentScore =
    evaluatePlayerContractPreference(
      currentPreference
    ).overallScore;

  const currentSalary =
    currentPreference.annualSalaryMillions;

  const base = {
    playerId: currentPreference.playerId,
    years: currentPreference.years,
    currentAnnualSalaryMillions: currentSalary,
    currentPreferenceScore: currentScore,
    requiredPreferenceScore,
    maximumAnnualSalaryMillions,
  };

  const unchanged = (reason: string) => ({
    ...base,
    shouldRequestIncrease: false,
    requestedAnnualSalaryMillions: currentSalary,
    projectedPreferenceScore: currentScore,
    annualSalaryIncreaseMillions: 0,
    reason,
  });

  if (currentScore >= requiredPreferenceScore) {
    return unchanged(
      "Current offer already satisfies player expectations."
    );
  }

  let low = Math.floor(currentSalary * 1000) + 1;

  let high = Math.floor(
    maximumAnnualSalaryMillions * 1000 + 1e-8
  );

  if (low > high) {
    return unchanged(
      "No additional salary is available within the limit."
    );
  }

  const scoreAt = (units: number) =>
    evaluatePlayerContractPreference({
      ...currentPreference,
      annualSalaryMillions: units / 1000,
    }).overallScore;

  if (scoreAt(high) < requiredPreferenceScore) {
    return unchanged(
      "Salary alone cannot satisfy player expectations within the limit."
    );
  }

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (scoreAt(middle) >= requiredPreferenceScore) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }

  const requestedSalary = low / 1000;

  return {
    ...base,
    shouldRequestIncrease: true,
    requestedAnnualSalaryMillions: requestedSalary,
    projectedPreferenceScore: scoreAt(low),
    annualSalaryIncreaseMillions: Number(
      (requestedSalary - currentSalary).toFixed(3)
    ),
    reason:
      "Calculated minimum salary required to satisfy player expectations.",
  };
}
