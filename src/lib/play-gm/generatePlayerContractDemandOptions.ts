import { evaluatePlayerContractPreference } from "./evaluatePlayerContractPreference";

type PreferenceInput = Parameters<
  typeof evaluatePlayerContractPreference
>[0];

export type PlayerContractDemandOptionsInput = {
  currentPreference: PreferenceInput;
  requiredPreferenceScore: number;
  maximumAnnualSalaryMillions: number;
  maximumContractYears: number;
};

export function generatePlayerContractDemandOptions(
  input: PlayerContractDemandOptionsInput
) {
  const {
    currentPreference,
    requiredPreferenceScore,
    maximumAnnualSalaryMillions,
    maximumContractYears,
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

  if (
    !Number.isInteger(maximumContractYears) ||
    maximumContractYears < currentPreference.years ||
    maximumContractYears > 15
  ) {
    throw new Error("Invalid maximum contract length.");
  }

  const currentScore =
    evaluatePlayerContractPreference(
      currentPreference
    ).overallScore;

  const currentTotal =
    currentPreference.years *
    currentPreference.annualSalaryMillions;

  const options: Array<{
    years: number;
    annualSalaryMillions: number;
    totalValueMillions: number;
    projectedPreferenceScore: number;
    additionalYears: number;
    additionalGuaranteedMoneyMillions: number;
  }> = [];

  if (currentScore < requiredPreferenceScore) {
    for (
      let years = currentPreference.years;
      years <= maximumContractYears;
      years++
    ) {
      let low = Math.ceil(
        currentPreference.annualSalaryMillions * 1000 - 1e-8
      );

      let high = Math.floor(
        maximumAnnualSalaryMillions * 1000 + 1e-8
      );

      const scoreAt = (units: number) =>
        evaluatePlayerContractPreference({
          ...currentPreference,
          years,
          annualSalaryMillions: units / 1000,
        }).overallScore;

      if (
        low > high ||
        scoreAt(high) < requiredPreferenceScore
      ) {
        continue;
      }

      while (low < high) {
        const middle = Math.floor((low + high) / 2);

        if (scoreAt(middle) >= requiredPreferenceScore) {
          high = middle;
        } else {
          low = middle + 1;
        }
      }

      const annualSalaryMillions = low / 1000;

      const totalValueMillions = Number(
        (years * annualSalaryMillions).toFixed(3)
      );

      options.push({
        years,
        annualSalaryMillions,
        totalValueMillions,
        projectedPreferenceScore: scoreAt(low),
        additionalYears:
          years - currentPreference.years,
        additionalGuaranteedMoneyMillions: Number(
          (totalValueMillions - currentTotal).toFixed(3)
        ),
      });
    }
  }

  options.sort(
    (a, b) =>
      a.totalValueMillions - b.totalValueMillions ||
      a.years - b.years ||
      a.annualSalaryMillions - b.annualSalaryMillions
  );

  return {
    playerId: currentPreference.playerId,
    currentPreferenceScore: currentScore,
    requiredPreferenceScore,
    currentOfferSatisfiesDemand:
      currentScore >= requiredPreferenceScore,
    optionCount: options.length,
    options,
    lowestCostOption: options[0] ?? null,
  };
}
