export type TeamCompetitivenessInput = {
  totalProjectedWar: number;
  projectionCoveragePercent?: number;
};

export function evaluateTeamCompetitiveness(
  input: TeamCompetitivenessInput
) {
  const {
    totalProjectedWar,
    projectionCoveragePercent = 100,
  } = input;

  if (
    !Number.isFinite(totalProjectedWar) ||
    !Number.isFinite(projectionCoveragePercent) ||
    projectionCoveragePercent < 0 ||
    projectionCoveragePercent > 100
  ) {
    throw new Error("Invalid team competitiveness input.");
  }

  const projectedWins = Number(
    Math.max(
      0,
      Math.min(162, 48 + totalProjectedWar)
    ).toFixed(1)
  );

  const rawScore = Math.max(
    0,
    Math.min(100, ((projectedWins - 60) / 40) * 100)
  );

  const confidence = projectionCoveragePercent / 100;

  const competitivenessScore = Number(
    (
      50 + (rawScore - 50) * confidence
    ).toFixed(2)
  );

  const classification =
    competitivenessScore >= 85
      ? "championship-contender"
      : competitivenessScore >= 65
        ? "playoff-contender"
        : competitivenessScore >= 40
          ? "competitive"
          : competitivenessScore >= 20
            ? "retooling"
            : "rebuilding";

  return {
    projectedWins,
    competitivenessScore,
    classification,
    projectionCoveragePercent,
    confidence,
    provisional: projectionCoveragePercent < 100,
  };
}
