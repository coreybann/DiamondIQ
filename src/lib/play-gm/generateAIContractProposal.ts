export type AIContractProposalInput = {
  marketAnnualSalaryMillions: number;
  marketYears: number;
  fitScore: number;
  financialFlexibilityScore?: number;
};

export function generateAIContractProposal(
  input: AIContractProposalInput
) {
  const {
    marketAnnualSalaryMillions,
    marketYears,
    fitScore,
    financialFlexibilityScore = 50,
  } = input;

  if (
    !Object.values(input).every(Number.isFinite) ||
    marketAnnualSalaryMillions <= 0 ||
    !Number.isInteger(marketYears) ||
    marketYears < 1 ||
    fitScore < 0 ||
    fitScore > 100 ||
    !Number.isFinite(financialFlexibilityScore) ||
    financialFlexibilityScore < 0 ||
    financialFlexibilityScore > 100
  ) {
    throw new Error("Invalid AI contract proposal input.");
  }

  const interestLevel =
    fitScore >= 70
      ? "strong"
      : fitScore >= 45
        ? "moderate"
        : "limited";

  const financialAdjustment =
    ((financialFlexibilityScore - 50) / 50) * 0.05;

  const salaryMultiplier = Number(
    (
      0.85 +
      (fitScore / 100) * 0.20 +
      financialAdjustment
    ).toFixed(4)
  );

  const annualSalaryMillions = Number(
    Math.max(
      0.78,
      marketAnnualSalaryMillions * salaryMultiplier
    ).toFixed(3)
  );

  const years = marketYears;

  return {
    years,
    annualSalaryMillions,
    totalValueMillions: Number(
      (years * annualSalaryMillions).toFixed(3)
    ),
    interestLevel,
    salaryMultiplier,
    financialFlexibilityScore,
    financialAdjustment,
    marketAnnualSalaryMillions,
    marketYears,
    fitScore,
  };
}
