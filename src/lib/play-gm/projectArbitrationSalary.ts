import type { GMPlayer } from "./universeTypes";
import { evaluateArbitrationEligibility } from "./evaluateArbitrationEligibility";

export type ArbitrationSalaryProjection = {
  playerId: number;
  arbitrationYear: number;
  currentSalaryMillions: number;
  projectedWar: number;
  projectedSalaryMillions: number;
  teamOfferMillions: number;
  playerRequestMillions: number;
  source: "simulated";
  modelVersion: 1;
};

export function projectArbitrationSalary(
  player: GMPlayer,
  projectedWar: number,
  minimumSalaryMillions = 0.78
): ArbitrationSalaryProjection | null {
  const eligibility =
    evaluateArbitrationEligibility(player);

  if (!eligibility.arbitrationEligible) {
    return null;
  }

  const salary = player.salaryMillions;

  if (
    salary === null ||
    !Number.isFinite(salary) ||
    salary <= 0 ||
    player.salaryType === "unknown" ||
    !Number.isFinite(projectedWar) ||
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0
  ) {
    return null;
  }

  const serviceDays = eligibility.serviceDays!;

  const superTwo =
    player.assignmentRights?.priorSeasonSuperTwo === true;

  const arbitrationYear = Math.min(
    superTwo ? 4 : 3,
    Math.max(
      1,
      Math.floor(serviceDays / 172) -
        (superTwo ? 1 : 2)
    )
  );

  const round = (value: number) =>
    Math.round(value * 100) / 100;

  const marketWarValueMillions = 8;

  const marketShare = superTwo
    ? [0.20, 0.35, 0.50, 0.70][arbitrationYear - 1]
    : [0.25, 0.45, 0.65][arbitrationYear - 1];

  const marketBasedSalary =
    Math.max(0, projectedWar) *
    marketWarValueMillions *
    marketShare;

  const performanceRaise =
    Math.max(0, projectedWar) *
    (0.35 + arbitrationYear * 0.15);

  const salaryBasedProjection =
    salary + performanceRaise;

  const salaryFloor = Math.max(
    minimumSalaryMillions,
    salary
  );

  const projectedSalaryMillions = round(
    Math.max(
      salaryFloor,
      marketBasedSalary * 0.55 +
      salaryBasedProjection * 0.45
    )
  );

  return {
    playerId: player.id,
    arbitrationYear,
    currentSalaryMillions: salary,
    projectedWar,
    projectedSalaryMillions,
    teamOfferMillions: round(
      Math.max(
        salaryFloor,
        projectedSalaryMillions * 0.90
      )
    ),
    playerRequestMillions: round(
      projectedSalaryMillions * 1.10
    ),
    source: "simulated",
    modelVersion: 1,
  };
}
