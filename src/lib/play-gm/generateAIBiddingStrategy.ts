export type AIBiddingStrategyInput = {
  teamId: number;
  playerId: number;
  fitScore: number;
  financialFlexibilityScore: number;
};

export function generateAIBiddingStrategy(
  input: AIBiddingStrategyInput
) {
  const {
    teamId,
    playerId,
    fitScore,
    financialFlexibilityScore,
  } = input;

  if (
    !Number.isSafeInteger(teamId) ||
    teamId <= 0 ||
    !Number.isSafeInteger(playerId) ||
    playerId <= 0 ||
    !Number.isFinite(fitScore) ||
    fitScore < 0 ||
    fitScore > 100 ||
    !Number.isFinite(financialFlexibilityScore) ||
    financialFlexibilityScore < 0 ||
    financialFlexibilityScore > 100
  ) {
    throw new Error("Invalid AI bidding strategy input.");
  }

  let seed = (
    Math.imul(teamId, 73856093) ^
    Math.imul(playerId, 19349663)
  ) >>> 0;

  seed = Math.imul(
    seed ^ (seed >>> 16),
    0x45d9f3b
  ) >>> 0;

  seed = (seed ^ (seed >>> 16)) >>> 0;

  const variation = (seed % 1000) / 999;

  const aggressionScore = Number(
    (
      fitScore * 0.45 +
      financialFlexibilityScore * 0.35 +
      variation * 100 * 0.20
    ).toFixed(2)
  );

  const biddingIncrementPercent = Number(
    (
      0.5 + (aggressionScore / 100) * 3
    ).toFixed(3)
  );

  const biddingMultiplier = Number(
    (1 + biddingIncrementPercent / 100)
      .toFixed(5)
  );

  const strategy =
    aggressionScore >= 75
      ? "aggressive"
      : aggressionScore >= 50
        ? "balanced"
        : "conservative";

  return {
    teamId,
    playerId,
    aggressionScore,
    biddingIncrementPercent,
    biddingMultiplier,
    strategy,
  };
}
