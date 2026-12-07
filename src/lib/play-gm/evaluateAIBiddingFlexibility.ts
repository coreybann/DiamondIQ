import { evaluateTeamBudget } from "./evaluateTeamBudget";
import { estimateUnknownPayrollReserve } from "./estimateUnknownPayrollReserve";
import type { GMUniverse } from "./universeTypes";

export function evaluateAIBiddingFlexibility(
  universe: GMUniverse,
  teamId: number
) {
  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("AI team not found.");
  }

  if (
    !Number.isFinite(team.payrollMillions) ||
    team.payrollMillions < 0
  ) {
    throw new Error("Invalid team payroll.");
  }

  const budget = evaluateTeamBudget(team);

  const estimate = team.payrollKnown
    ? null
    : estimateUnknownPayrollReserve(universe, teamId);

  const basePayrollMillions = Math.max(
    team.payrollMillions,
    estimate?.knownPayrollMillions ?? 0
  );

  const unknownSalaryReserveMillions =
    estimate?.reserveMillions ?? 0;

  const pendingOffers = (
    universe.contractOffers ?? []
  ).filter(
    offer =>
      offer.teamId === teamId &&
      offer.status === "pending"
  );

  if (pendingOffers.some(
    offer =>
      !Number.isFinite(offer.annualSalaryMillions) ||
      offer.annualSalaryMillions < 0
  )) {
    throw new Error("Invalid pending payroll commitment.");
  }

  const reservedPayrollMillions = pendingOffers.reduce(
    (sum, offer) => sum + offer.annualSalaryMillions,
    0
  );

  const committedPayrollMillions = Number(
    (
      basePayrollMillions +
      unknownSalaryReserveMillions +
      reservedPayrollMillions
    ).toFixed(3)
  );

  const target = budget.targetPayrollMillions;

  const financialFlexibilityScore =
    budget.ownershipBudgetKnown &&
    typeof target === "number" &&
    target > 0
      ? Number(
          (
            Math.max(
              0,
              Math.min(
                1,
                (target - committedPayrollMillions) /
                (target * 0.25)
              )
            ) * 100
          ).toFixed(2)
        )
      : 0;

  return {
    teamId,
    basePayrollMillions,
    unknownSalaryReserveMillions,
    reservedPayrollMillions,
    committedPayrollMillions,
    financialFlexibilityScore,
    ownershipBudgetKnown: budget.ownershipBudgetKnown,
    payrollEstimated: !team.payrollKnown,
  };
}
