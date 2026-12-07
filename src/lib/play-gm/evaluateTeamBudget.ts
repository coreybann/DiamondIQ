import type { GMTeam } from "./universeTypes";

export type GMTeamBudget = {
  teamId: number;
  currentPayrollMillions: number;
  budgetMillions: number;
  availablePayrollMillions: number;
  payrollKnown: boolean;
  ownershipBudgetKnown: boolean;
  targetPayrollMillions: number;
  flexiblePayrollMillions: number;
  exceptionalPayrollMillions: number;
  flexibleSpendingMillions: number;
  exceptionalSpendingMillions: number;
};

export function evaluateTeamBudget(
  team: GMTeam
): GMTeamBudget {
  const payrollKnown =
    team.payrollKnown &&
    Number.isFinite(team.payrollMillions) &&
    team.payrollMillions >= 0;

  const currentPayroll =
    Number.isFinite(team.payrollMillions) &&
    team.payrollMillions >= 0
      ? team.payrollMillions
      : 0;

  const ownership = team.ownershipBudget;

  const ownershipBudgetKnown =
    ownership !== undefined &&
    Number.isFinite(ownership.targetPayrollMillions) &&
    Number.isFinite(ownership.flexiblePayrollMillions) &&
    Number.isFinite(ownership.exceptionalPayrollMillions) &&
    ownership.targetPayrollMillions > 0 &&
    ownership.flexiblePayrollMillions >=
      ownership.targetPayrollMillions &&
    ownership.exceptionalPayrollMillions >=
      ownership.flexiblePayrollMillions;

  const target = ownershipBudgetKnown
    ? ownership!.targetPayrollMillions
    : 0;

  const flexible = ownershipBudgetKnown
    ? ownership!.flexiblePayrollMillions
    : 0;

  const exceptional = ownershipBudgetKnown
    ? ownership!.exceptionalPayrollMillions
    : 0;

  const canCalculateSpending =
    payrollKnown && ownershipBudgetKnown;

  return {
    teamId: team.id,
    currentPayrollMillions: currentPayroll,
    budgetMillions: target,
    availablePayrollMillions: canCalculateSpending
      ? Math.max(0, target - currentPayroll)
      : 0,
    payrollKnown,
    ownershipBudgetKnown,
    targetPayrollMillions: target,
    flexiblePayrollMillions: flexible,
    exceptionalPayrollMillions: exceptional,
    flexibleSpendingMillions: canCalculateSpending
      ? Math.max(0, flexible - currentPayroll)
      : 0,
    exceptionalSpendingMillions: canCalculateSpending
      ? Math.max(0, exceptional - currentPayroll)
      : 0,
  };
}
