import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type {
  TeamPositionStrength,
  PositionStrength,
} from "./evaluateTeamPositionStrength";

export type FreeAgentFitEvaluation = {
  teamId: number;
  playerId: number;
  position: string;
  projectedWar: number;
  existingPositionWar: number;
  positionPlayerCount: number;
  needScore: number;
  valueScore: number;
  confidenceMultiplier: number;
  overallFitScore: number;
  recommendation: "strong" | "moderate" | "low";
};

function normalizePosition(position: string): string {
  const value = position.trim().toUpperCase();

  if (["LF", "CF", "RF"].includes(value)) {
    return value;
  }

  if (["P", "SP", "RP"].includes(value)) {
    return value;
  }

  return value;
}

function getPositionStrength(
  position: string,
  teamStrength: TeamPositionStrength
): PositionStrength | undefined {
  return teamStrength.positions.find(
    (entry) => entry.position === position
  );
}

export function evaluateFreeAgentFit(
  playerPosition: string,
  valuation: FreeAgentValuation,
  teamStrength: TeamPositionStrength
): FreeAgentFitEvaluation {
  const position = normalizePosition(playerPosition);

  const existing = getPositionStrength(
    position,
    teamStrength
  );

  const existingPositionWar = existing?.projectedWar ?? 0;
  const positionPlayerCount = existing?.playerCount ?? 0;

  const projectedWar = Math.max(
    0,
    valuation.projectedWar ?? 0
  );

  // Initial positional need estimate.
  // More existing WAR reduces urgency.
  const needScore = Math.max(
    0,
    Math.min(
      100,
      70 - existingPositionWar * 10 -
        positionPlayerCount * 5
    )
  );

  // Surplus value measures expected production
  // relative to estimated contract cost.
  const valueScore = Math.max(
    0,
    Math.min(
      100,
      50 + valuation.annualSurplusMillions * 3
    )
  );

  const confidenceMultiplier =
    valuation.projectedWarSource === "projection"
      ? 1
      : 0.85;

  const overallFitScore = Math.round(
    (needScore * 0.45 +
      valueScore * 0.35 +
      Math.min(100, projectedWar * 20) * 0.2) *
      confidenceMultiplier
  );

  const recommendation: FreeAgentFitEvaluation["recommendation"] =
    overallFitScore >= 70
      ? "strong"
      : overallFitScore >= 45
        ? "moderate"
        : "low";

  return {
    teamId: teamStrength.teamId,
    playerId: valuation.playerId,
    position,
    projectedWar,
    existingPositionWar,
    positionPlayerCount,
    needScore,
    valueScore,
    confidenceMultiplier,
    overallFitScore,
    recommendation,
  };
}
