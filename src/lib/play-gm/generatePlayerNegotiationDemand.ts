import type { evaluatePlayerContractDecision } from "./evaluatePlayerContractDecision";

type ContractDecision = ReturnType<
  typeof evaluatePlayerContractDecision
>;

export function generatePlayerNegotiationDemand(
  evaluation: ContractDecision
) {
  const currentScore = evaluation.preferredOfferScore;
  const requiredScore = evaluation.thresholds.acceptanceScore;

  const base = {
    playerId: evaluation.playerId,
    currentScore,
    requiredScore,
    stage: evaluation.timing.stage,
  };

  if (
    currentScore === null ||
    evaluation.decision !== "negotiate" ||
    !evaluation.thresholds.canAccept
  ) {
    return {
      ...base,
      shouldRequestImprovement: false,
      requestedImprovement: 0,
      reason: "Player is not requesting a counteroffer.",
    };
  }

  const requestedImprovement = Number(
    Math.max(0, requiredScore - currentScore).toFixed(3)
  );

  return {
    ...base,
    shouldRequestImprovement:
      requestedImprovement > 0,
    requestedImprovement,
    reason:
      "Player requests improved contract terms that meet acceptance expectations.",
  };
}
