import type { GMUniverse } from "./universeTypes";

export type GMContractExtensionValuation = {
  playerId: number;
  recommendedYears: number;
  recommendedAnnualSalaryMillions: number;
  recommendedTotalMillions: number;
  minimumAnnualSalaryMillions: number;
  projectedWar: number | null;
  confidence: "high" | "medium" | "low";
};

export function evaluateContractExtensionValue(
  universe: GMUniverse,
  playerId: number,
  projectedWar: number | null,
  minimumSalaryMillions: number = 0.8
): GMContractExtensionValuation {
  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  if (
    projectedWar !== null &&
    !Number.isFinite(projectedWar)
  ) {
    throw new Error("Invalid projected WAR.");
  }

  if (
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0
  ) {
    throw new Error("Invalid minimum salary.");
  }

  const ageKnown =
    player.age !== null &&
    Number.isFinite(player.age) &&
    player.age >= 16;

  const age = ageKnown ? player.age! : 30;

  const salary =
    player.contractTerms?.annualSalaryMillions ??
    player.salaryMillions;

  const salaryKnown =
    salary !== null &&
    Number.isFinite(salary) &&
    salary >= 0;

  const currentSalary = salaryKnown
    ? salary!
    : minimumSalaryMillions;

  const serviceDays =
    player.assignmentRights?.majorLeagueServiceDays;

  const serviceKnown =
    typeof serviceDays === "number" &&
    Number.isFinite(serviceDays) &&
    serviceDays >= 0;

  const serviceYears = serviceKnown
    ? serviceDays! / 172
    : 6;

  const war = Math.max(0, projectedWar ?? 0);

  let years =
    age <= 25 ? 7 :
    age <= 28 ? 6 :
    age <= 31 ? 4 :
    age <= 34 ? 3 :
    age <= 37 ? 2 : 1;

  if (war < 1) {
    years = Math.min(years, 2);
  } else if (war < 2) {
    years = Math.min(years, 4);
  }

  if (projectedWar === null) {
    years = Math.min(years, 2);
  }

  const ageFactor =
    age <= 28 ? 1 :
    age <= 31 ? 0.95 :
    age <= 34 ? 0.85 :
    age <= 37 ? 0.70 : 0.55;

  const controlFactor =
    serviceYears < 3 ? 0.60 :
    serviceYears < 6 ? 0.80 : 1;

  const marketValue =
    war * 8.5 * ageFactor * controlFactor;

  const salaryFloor =
    currentSalary * (age >= 34 ? 0.75 : 1.05);

  const round = (value: number) =>
    Number(value.toFixed(3));

  const annual = round(Math.max(
    minimumSalaryMillions,
    projectedWar === null
      ? currentSalary
      : Math.max(marketValue, salaryFloor)
  ));

  const confidence =
    projectedWar === null ? "low" :
    ageKnown && salaryKnown && serviceKnown
      ? "high"
      : "medium";

  return {
    playerId,
    recommendedYears: years,
    recommendedAnnualSalaryMillions: annual,
    recommendedTotalMillions: round(annual * years),
    minimumAnnualSalaryMillions: round(Math.max(
      minimumSalaryMillions,
      annual * 0.85
    )),
    projectedWar,
    confidence,
  };
}
