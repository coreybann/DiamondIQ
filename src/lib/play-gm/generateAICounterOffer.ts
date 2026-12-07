export type AICounterOfferInput = {
  currentAnnualSalaryMillions: number;
  competingAnnualSalaryMillions: number;
  marketAnnualSalaryMillions: number;
  fitScore: number;
  financialFlexibilityScore: number;
  biddingMultiplier?: number;
};

export function generateAICounterOffer(
  input: AICounterOfferInput
) {
  const {
    currentAnnualSalaryMillions,
    competingAnnualSalaryMillions,
    marketAnnualSalaryMillions,
    fitScore,
    financialFlexibilityScore,
    biddingMultiplier = 1.02,
  } = input;

  if (
    ![
      currentAnnualSalaryMillions,
      competingAnnualSalaryMillions,
      marketAnnualSalaryMillions,
      fitScore,
      financialFlexibilityScore,
      biddingMultiplier,
    ].every(Number.isFinite) ||
    biddingMultiplier < 1.005 ||
    biddingMultiplier > 1.035 ||
    currentAnnualSalaryMillions <= 0 ||
    competingAnnualSalaryMillions <= 0 ||
    marketAnnualSalaryMillions <= 0 ||
    fitScore < 0 ||
    fitScore > 100 ||
    financialFlexibilityScore < 0 ||
    financialFlexibilityScore > 100
  ) {
    throw new Error("Invalid AI counteroffer input.");
  }

  const maximumMultiplier =
    1 + (fitScore / 100) * 0.15 +
    (financialFlexibilityScore / 100) * 0.10;

  const maximumAnnualSalaryMillions = Number(
    (marketAnnualSalaryMillions * maximumMultiplier)
      .toFixed(3)
  );

  const proposedAnnualSalaryMillions = Number(
    (
      Math.max(
        currentAnnualSalaryMillions,
        competingAnnualSalaryMillions
      ) * biddingMultiplier
    ).toFixed(3)
  );

  const shouldCounter =
    competingAnnualSalaryMillions >=
      currentAnnualSalaryMillions &&
    proposedAnnualSalaryMillions >
      currentAnnualSalaryMillions &&
    proposedAnnualSalaryMillions <=
      maximumAnnualSalaryMillions;

  return {
    shouldCounter,
    annualSalaryMillions: shouldCounter
      ? proposedAnnualSalaryMillions
      : currentAnnualSalaryMillions,
    maximumAnnualSalaryMillions,
    maximumMultiplier,
    biddingMultiplier,
    biddingIncrementPercent: Number(
      ((biddingMultiplier - 1) * 100).toFixed(3)
    ),
    reason: shouldCounter
      ? "Competitive counteroffer."
      : competingAnnualSalaryMillions <
          currentAnnualSalaryMillions
        ? "Current offer remains competitive."
        : "Counteroffer exceeds bidding preference.",
  };
}
