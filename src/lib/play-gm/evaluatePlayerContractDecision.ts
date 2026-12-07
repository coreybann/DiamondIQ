import { evaluatePlayerNegotiationStage } from "./evaluatePlayerNegotiationStage";
import { generatePlayerAcceptanceThresholds } from "./generatePlayerAcceptanceThresholds";

export type PlayerContractDecision =
  | "accept"
  | "negotiate"
  | "reject"
  | "wait";

export type PlayerContractDecisionInput = {
  playerId: number;
  age: number | null;
  marketAnnualSalaryMillions: number;
  negotiationStartDate: string;
  currentDate: string;
  preferredOfferScore: number | null;
};

export function evaluatePlayerContractDecision(
  input: PlayerContractDecisionInput
) {
  const score = input.preferredOfferScore;

  if (
    score !== null &&
    (
      !Number.isFinite(score) ||
      score < 0 ||
      score > 100
    )
  ) {
    throw new Error("Invalid contract preference score.");
  }

  const timing = evaluatePlayerNegotiationStage(
    input.playerId,
    input.age,
    input.marketAnnualSalaryMillions,
    input.negotiationStartDate,
    input.currentDate
  );

  const thresholds = generatePlayerAcceptanceThresholds(
    input.playerId,
    timing.stage
  );

  let decision: PlayerContractDecision;
  let reason: string;

  if (score === null) {
    decision = "wait";
    reason = "Player has no pending contract offers.";
  } else if (!thresholds.canAccept) {
    decision = "wait";
    reason = "Player is still exploring the market.";
  } else if (score >= thresholds.acceptanceScore) {
    decision = "accept";
    reason = "Preferred offer meets player expectations.";
  } else if (score >= thresholds.negotiationScore) {
    decision = "negotiate";
    reason = "Preferred offer is competitive but needs improvement.";
  } else if (
    score < thresholds.minimumConsiderationScore
  ) {
    decision = "reject";
    reason = "Preferred offer falls below minimum expectations.";
  } else {
    decision = "wait";
    reason = "Player is waiting for a stronger contract offer.";
  }

  return {
    playerId: input.playerId,
    decision,
    reason,
    preferredOfferScore: score,
    timing,
    thresholds,
    acceptanceScoreGap:
      score === null
        ? null
        : Number(
            (thresholds.acceptanceScore - score).toFixed(2)
          ),
  };
}
