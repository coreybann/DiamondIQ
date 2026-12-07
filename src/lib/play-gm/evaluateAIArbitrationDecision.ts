import type { GMUniverse } from "./universeTypes";
import {
  evaluateArbitrationTenderEligibility,
  type ArbitrationContractControl,
} from "./evaluateArbitrationTenderEligibility";
import { projectArbitrationSalary } from "./projectArbitrationSalary";

export function evaluateAIArbitrationDecision(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  contractControl: ArbitrationContractControl,
  projectedWar: number
) {
  const review = (reason: string) => ({
    decision: "requires-review" as const,
    reason,
  });

  const eligibility =
    evaluateArbitrationTenderEligibility(
      universe,
      teamId,
      playerId,
      contractControl
    );

  if (!eligibility.eligible) {
    return review(eligibility.reason);
  }

  if (
    universe.arbitrationRecords?.some(record =>
      record.playerId === playerId &&
      record.season === universe.season
    )
  ) {
    return review(
      "Arbitration decision already recorded."
    );
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const projection = projectArbitrationSalary(
    player,
    projectedWar
  );

  if (!projection) {
    return review(
      "Arbitration salary projection unavailable."
    );
  }

  const marketValueMillions =
    Math.max(0, projectedWar) * 8;

  const salaryMillions =
    projection.projectedSalaryMillions;

  const surplusValueMillions =
    Math.round(
      (marketValueMillions - salaryMillions) * 100
    ) / 100;

  const affordableDepth =
    salaryMillions <= 1.5 &&
    projectedWar >= 0;

  const productivePlayer =
    projectedWar >= 0.5 &&
    surplusValueMillions >= 0;

  const decision =
    affordableDepth || productivePlayer
      ? "tender" as const
      : "non-tender" as const;

  return {
    decision,
    playerId,
    teamId,
    projectedWar,
    projectedSalaryMillions: salaryMillions,
    marketValueMillions,
    surplusValueMillions,
    reason:
      decision === "tender"
        ? "Projected production or affordable roster depth justifies retention."
        : "Projected production does not justify arbitration salary.",
  };
}
