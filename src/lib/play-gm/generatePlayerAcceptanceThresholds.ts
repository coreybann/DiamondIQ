import type { PlayerNegotiationStage } from "./evaluatePlayerNegotiationStage";

export function generatePlayerAcceptanceThresholds(
  playerId: number,
  stage: PlayerNegotiationStage
) {
  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player ID.");
  }

  const variation =
    ((Math.imul(playerId ^ 131, 2654435761) >>> 0)
      % 1000) / 999;

  const adjustment = (variation - 0.5) * 8;

  let baseAcceptanceScore: number;

  switch (stage) {
    case "exploring-market":
      baseAcceptanceScore = 95;
      break;

    case "active-negotiations":
      baseAcceptanceScore = 84;
      break;

    case "decision-window":
      baseAcceptanceScore = 73;
      break;

    case "extended-negotiations":
      baseAcceptanceScore = 65;
      break;

    default:
      throw new Error("Invalid negotiation stage.");
  }

  const acceptanceScore = Number(
    (baseAcceptanceScore + adjustment).toFixed(2)
  );

  const negotiationScore = Number(
    (acceptanceScore - 12).toFixed(2)
  );

  const minimumConsiderationScore = Number(
    (acceptanceScore - 25).toFixed(2)
  );

  return {
    playerId,
    stage,
    acceptanceScore,
    negotiationScore,
    minimumConsiderationScore,
    canAccept: stage !== "exploring-market",
  };
}
