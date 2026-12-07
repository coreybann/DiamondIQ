export type PlayerSigningPriorityInput = {
  playerId: number;
  preferredOfferScore: number;
  acceptanceThreshold: number;
  elapsedNegotiationDays: number;
  marketAnnualSalaryMillions: number;
  pendingOfferCount: number;
};

export function calculatePlayerSigningPriority(
  input: PlayerSigningPriorityInput
) {
  if (
    !Number.isSafeInteger(input.playerId) ||
    input.playerId <= 0
  ) {
    throw new Error("Invalid signing priority player ID.");
  }

  if (
    !Number.isFinite(input.preferredOfferScore) ||
    input.preferredOfferScore < 0 ||
    input.preferredOfferScore > 100 ||
    !Number.isFinite(input.acceptanceThreshold) ||
    input.acceptanceThreshold < 0 ||
    input.acceptanceThreshold > 100
  ) {
    throw new Error("Invalid player acceptance scores.");
  }

  if (
    !Number.isInteger(input.elapsedNegotiationDays) ||
    input.elapsedNegotiationDays < 0
  ) {
    throw new Error("Invalid negotiation duration.");
  }

  if (
    !Number.isFinite(input.marketAnnualSalaryMillions) ||
    input.marketAnnualSalaryMillions <= 0
  ) {
    throw new Error("Invalid player market value.");
  }

  if (
    !Number.isInteger(input.pendingOfferCount) ||
    input.pendingOfferCount < 1
  ) {
    throw new Error("Invalid pending offer count.");
  }

  const clamp = (value: number) =>
    Math.max(0, Math.min(100, value));

  const acceptanceMargin =
    input.preferredOfferScore -
    input.acceptanceThreshold;

  const readinessScore = clamp(
    50 + acceptanceMargin * 2.5
  );

  const durationScore = clamp(
    input.elapsedNegotiationDays / 60 * 100
  );

  const marketValueScore = clamp(
    input.marketAnnualSalaryMillions / 40 * 100
  );

  const marketCompetitionScore = clamp(
    input.pendingOfferCount / 5 * 100
  );

  const priorityScore = Number((
    readinessScore * 0.45 +
    durationScore * 0.25 +
    marketValueScore * 0.20 +
    marketCompetitionScore * 0.10
  ).toFixed(3));

  return {
    playerId: input.playerId,
    priorityScore,
    acceptanceMargin,
    meetsAcceptanceThreshold:
      acceptanceMargin >= 0,
    scores: {
      readiness: readinessScore,
      duration: durationScore,
      marketValue: marketValueScore,
      marketCompetition: marketCompetitionScore,
    },
  };
}
