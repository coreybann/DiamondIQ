import type { GMPlayer } from "./universeTypes";

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function evaluatePlayerExpendability(
  player: GMPlayer,
  projectedWar: number | null
) {
  if (
    projectedWar !== null &&
    !Number.isFinite(projectedWar)
  ) {
    throw new Error("Invalid projected WAR.");
  }

  const projectionKnown = projectedWar !== null;

  const performanceScore = projectionKnown
    ? clamp(85 - projectedWar * 30)
    : 25;

  const prospectScore = clamp(
    player.prospectProjectionScore ?? 0
  );

  const developmentScore = clamp(
    player.prospectDevelopmentScore ?? 0
  );

  const futureValue = Math.max(
    prospectScore,
    developmentScore
  );

  const futureValueScore = 100 - futureValue;

  const ageScore =
    player.age === null
      ? 25
      : clamp((player.age - 22) * 7);

  const salaryKnown =
    player.salaryMillions !== null &&
    Number.isFinite(player.salaryMillions) &&
    player.salaryMillions >= 0;

  const estimatedAnnualValueMillions =
    projectedWar === null
      ? null
      : Math.max(0, projectedWar) * 8;

  const salaryEfficiencyScore =
    salaryKnown &&
    estimatedAnnualValueMillions !== null
      ? clamp(
          50 +
          (
            player.salaryMillions! -
            estimatedAnnualValueMillions
          ) * 4
        )
      : 25;

  const expendabilityScore = Number(
    (
      performanceScore * 0.45 +
      futureValueScore * 0.25 +
      ageScore * 0.15 +
      salaryEfficiencyScore * 0.15
    ).toFixed(2)
  );

  return {
    playerId: player.id,
    playerName: player.name,
    position: player.position,
    age: player.age,
    projectedWar,
    projectionKnown,
    salaryKnown,
    salaryMillions: player.salaryMillions,
    estimatedAnnualValueMillions,
    futureValue,
    expendabilityScore,
    scores: {
      performance: performanceScore,
      futureValue: futureValueScore,
      age: ageScore,
      salaryEfficiency: salaryEfficiencyScore,
    },
  };
}
