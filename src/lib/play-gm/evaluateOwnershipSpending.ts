import { evaluateTeamBudget } from "./evaluateTeamBudget";
import type { GMTeam } from "./universeTypes";

export type OwnershipSpendingTier =
  | "within-target"
  | "flexible"
  | "exceptional"
  | "special-approval"
  | "unknown";

export function evaluateOwnershipSpending(
  team: GMTeam,
  additionalPayrollMillions: number
) {
  if (
    !Number.isFinite(additionalPayrollMillions) ||
    additionalPayrollMillions < 0
  ) {
    throw new Error("Invalid additional payroll amount.");
  }

  const budget = evaluateTeamBudget(team);

  const projectedPayrollMillions = Number(
    (
      team.payrollMillions + additionalPayrollMillions
    ).toFixed(3)
  );

  let tier: OwnershipSpendingTier = "unknown";

  if (budget.payrollKnown && budget.ownershipBudgetKnown) {
    if (
      projectedPayrollMillions <= budget.targetPayrollMillions
    ) {
      tier = "within-target";
    } else if (
      projectedPayrollMillions <= budget.flexiblePayrollMillions
    ) {
      tier = "flexible";
    } else if (
      projectedPayrollMillions <= budget.exceptionalPayrollMillions
    ) {
      tier = "exceptional";
    } else {
      tier = "special-approval";
    }
  }

  return {
    teamId: team.id,
    tier,
    currentPayrollMillions: team.payrollMillions,
    additionalPayrollMillions,
    projectedPayrollMillions,
    automaticallyApproved: tier === "within-target",
    requiresOwnershipReview:
      tier === "flexible" ||
      tier === "exceptional" ||
      tier === "special-approval",
    financialInformationComplete:
      budget.payrollKnown && budget.ownershipBudgetKnown,
  };
}
