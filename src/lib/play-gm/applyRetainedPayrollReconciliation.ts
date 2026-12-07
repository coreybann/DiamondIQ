import type { GMUniverse } from "./universeTypes";
import {
  evaluateRetainedPayrollReconciliation,
  type GMRetainedPayrollBaseline,
} from "./evaluateRetainedPayrollReconciliation";

export function applyRetainedPayrollReconciliation(
  universe: GMUniverse,
  teamId: number,
  baseline: GMRetainedPayrollBaseline
) {
  const evaluation =
    evaluateRetainedPayrollReconciliation(
      universe,
      teamId,
      baseline
    );

  if (
    !evaluation.canReconcile ||
    evaluation.reconciledPayrollMillions === null
  ) {
    return {
      universe,
      evaluation,
      applied: false,
      nextBaseline: null,
    };
  }

  const nextBaseline: GMRetainedPayrollBaseline = {
    season: universe.season,
    payrollMillions:
      evaluation.reconciledPayrollMillions,
    includedRetainedSalaryMillions:
      evaluation.knownRetainedSalaryMillions,
  };

  if (evaluation.payrollAdjustmentMillions === 0) {
    return {
      universe,
      evaluation,
      applied: false,
      nextBaseline,
    };
  }

  const updated: GMUniverse = {
    ...universe,
    teams: universe.teams.map(team =>
      team.id === teamId
        ? {
            ...team,
            payrollMillions:
              evaluation.reconciledPayrollMillions!,
          }
        : team
    ),
  };

  return {
    universe: updated,
    evaluation,
    applied: true,
    nextBaseline,
  };
}
