import type { GMContractOfferOption } from "./contractOfferTypes";
import { generatePlayerContractPreferences } from "./generatePlayerContractPreferences";

export type PlayerContractEvaluationInput = {
  playerId: number;
  age: number | null;
  years: number;
  annualSalaryMillions: number;
  option?: GMContractOfferOption;
  marketYears: number;
  marketAnnualSalaryMillions: number;
  playingTimeScore: number;
  competitivenessScore: number;
  familiarityScore: number;
};

export function evaluatePlayerContractPreference(
  input: PlayerContractEvaluationInput
) {
  const {
    playerId,
    age,
    years,
    annualSalaryMillions,
    marketYears,
    marketAnnualSalaryMillions,
    playingTimeScore,
    competitivenessScore,
    familiarityScore,
  } = input;

  if (
    !Number.isInteger(years) ||
    years <= 0 ||
    !Number.isInteger(marketYears) ||
    marketYears <= 0 ||
    !Number.isFinite(annualSalaryMillions) ||
    annualSalaryMillions <= 0 ||
    !Number.isFinite(marketAnnualSalaryMillions) ||
    marketAnnualSalaryMillions <= 0 ||
    ![
      playingTimeScore,
      competitivenessScore,
      familiarityScore,
    ].every(
      score =>
        Number.isFinite(score) &&
        score >= 0 &&
        score <= 100
    )
  ) {
    throw new Error("Invalid player contract evaluation input.");
  }

  const preferences = generatePlayerContractPreferences(
    playerId,
    age
  );

  const totalValueMillions =
    years * annualSalaryMillions;

  const marketTotalMillions =
    marketYears * marketAnnualSalaryMillions;

  const relativeScore = (ratio: number) =>
    Math.max(0, Math.min(100, ratio * 75));

  const scores = {
    guaranteedMoney: relativeScore(
      totalValueMillions / marketTotalMillions
    ),
    annualSalary: relativeScore(
      annualSalaryMillions / marketAnnualSalaryMillions
    ),
    contractSecurity: relativeScore(
      years / marketYears
    ),
    playingTime: playingTimeScore,
    competitiveness: competitivenessScore,
    familiarity: familiarityScore,
  };

  const weights = preferences.weights;

  const option = input.option;

  if (option && (
    !["club", "player", "mutual"].includes(option.optionType) ||
    !Number.isFinite(option.optionSalaryMillions) ||
    option.optionSalaryMillions < 0.8 ||
    option.optionSalaryMillions > 100 ||
    years >= 15
  )) {
    throw new Error("Invalid contract option terms.");
  }

  const optionSalaryRatio = option
    ? Math.min(
        1.5,
        option.optionSalaryMillions / marketAnnualSalaryMillions
      )
    : 0;

  const optionPreferenceAdjustment =
    option?.optionType === "player"
      ? 5 * optionSalaryRatio
      : option?.optionType === "mutual"
        ? 2 * optionSalaryRatio
        : option?.optionType === "club"
          ? -2
          : 0;

  const baseScore = Number(
    (
      scores.guaranteedMoney * weights.guaranteedMoney +
      scores.annualSalary * weights.annualSalary +
      scores.contractSecurity * weights.contractSecurity +
      scores.playingTime * weights.playingTime +
      scores.competitiveness * weights.competitiveness +
      scores.familiarity * weights.familiarity
    ).toFixed(3)
  );

  const overallScore = Number(
    Math.max(
      0,
      Math.min(100, baseScore + optionPreferenceAdjustment)
    ).toFixed(3)
  );

  return {
    playerId,
    overallScore,
    optionPreferenceAdjustment,
    totalValueMillions: Number(
      totalValueMillions.toFixed(3)
    ),
    marketTotalMillions: Number(
      marketTotalMillions.toFixed(3)
    ),
    scores,
    weights,
  };
}
