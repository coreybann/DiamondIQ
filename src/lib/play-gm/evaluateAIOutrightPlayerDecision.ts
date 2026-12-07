import type { GMPlayer } from "./universeTypes";
import {
  validateOutrightPlayerDecision,
  type GMOutrightPlayerDecision,
} from "./validateOutrightPlayerDecision";

export type AIOutrightDecisionContext = {
  projectedWar: number | null;
  marketAnnualSalaryMillions: number | null;
  mlbReturnProbability: number | null;
  guaranteedSalaryAtRiskMillions: number | null;
};

export function evaluateAIOutrightPlayerDecision(
  player: GMPlayer,
  context: AIOutrightDecisionContext
) {
  for (const value of [
    context.projectedWar,
    context.marketAnnualSalaryMillions,
    context.mlbReturnProbability,
    context.guaranteedSalaryAtRiskMillions,
  ]) {
    if (value !== null && !Number.isFinite(value)) {
      throw new Error("Invalid outright decision context.");
    }
  }

  if (
    (context.marketAnnualSalaryMillions !== null &&
      context.marketAnnualSalaryMillions < 0) ||
    (context.guaranteedSalaryAtRiskMillions !== null &&
      context.guaranteedSalaryAtRiskMillions < 0) ||
    (context.mlbReturnProbability !== null &&
      (
        context.mlbReturnProbability < 0 ||
        context.mlbReturnProbability > 1
      ))
  ) {
    throw new Error("Invalid outright decision context.");
  }

  const acceptance = validateOutrightPlayerDecision(
    player,
    "accept-assignment"
  );

  const election = validateOutrightPlayerDecision(
    player,
    "elect-free-agency"
  );

  const refusal = validateOutrightPlayerDecision(
    player,
    "refuse-consent"
  );

  function result(
    decision: GMOutrightPlayerDecision | null,
    reason: string
  ) {
    return {
      playerId: player.id,
      decision,
      reason,
      requiresReview: decision === null,
      writtenConsent:
        decision === "accept-assignment" &&
        acceptance.grantsAssignmentConsent,
    };
  }

  if (acceptance.requiresReview) {
    return result(
      null,
      "Assignment rights require review."
    );
  }

  if (
    acceptance.valid &&
    !election.valid &&
    !refusal.valid
  ) {
    return result(
      "accept-assignment",
      "Player has no alternative assignment election rights."
    );
  }

  const {
    projectedWar,
    marketAnnualSalaryMillions,
    mlbReturnProbability,
    guaranteedSalaryAtRiskMillions,
  } = context;

  if (
    projectedWar === null ||
    marketAnnualSalaryMillions === null ||
    mlbReturnProbability === null ||
    guaranteedSalaryAtRiskMillions === null
  ) {
    return result(
      null,
      "Insufficient player market or financial information."
    );
  }

  const netMarketOpportunity =
    marketAnnualSalaryMillions -
    guaranteedSalaryAtRiskMillions;

  if (
    election.valid &&
    netMarketOpportunity >= 0.8 &&
    projectedWar >= 0.5 &&
    mlbReturnProbability < 0.65
  ) {
    return result(
      "elect-free-agency",
      "Player prefers available MLB market opportunities."
    );
  }

  if (
    refusal.valid &&
    mlbReturnProbability <= 0.25 &&
    netMarketOpportunity < 0.8
  ) {
    return result(
      "refuse-consent",
      "Player prefers to protect existing contractual rights."
    );
  }

  if (acceptance.valid) {
    return result(
      "accept-assignment",
      "Remaining with the organization offers the preferred opportunity."
    );
  }

  return result(
    null,
    "No supported player decision could be established."
  );
}
