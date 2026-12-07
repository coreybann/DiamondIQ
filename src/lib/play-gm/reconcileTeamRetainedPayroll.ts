import type { GMUniverse } from "./universeTypes";
import {
  buildRetainedPayrollBaseline,
} from "./buildRetainedPayrollBaseline";
import {
  applyRetainedPayrollReconciliation,
} from "./applyRetainedPayrollReconciliation";

export function reconcileTeamRetainedPayroll(
  universe: GMUniverse,
  teamId: number
) {
  const baseline = buildRetainedPayrollBaseline(
    universe,
    teamId
  );

  const result = applyRetainedPayrollReconciliation(
    universe,
    teamId,
    baseline
  );

  if (
    !result.evaluation.canReconcile ||
    result.nextBaseline === null
  ) {
    return {
      ...result,
      ledgerUpdated: false,
    };
  }

  let ledgerUpdated = false;

  const obligations = (
    result.universe.retainedSalaryObligations ?? []
  ).map(obligation => {
    if (
      obligation.teamId !== teamId ||
      obligation.season !== universe.season
    ) {
      return obligation;
    }

    const included =
      obligation.seasonAllocations !== undefined
        ? obligation.seasonAllocations.find(
            allocation =>
              allocation.season === universe.season
          )?.retainedSalaryMillions ?? 0
        : obligation.retainedSalaryMillions;

    if (included === null) {
      throw new Error(
        "Unresolved obligation cannot be reconciled."
      );
    }

    if (
      obligation.payrollIncludedSalaryMillions === included
    ) {
      return obligation;
    }

    ledgerUpdated = true;

    return {
      ...obligation,
      payrollIncludedSalaryMillions: included,
    };
  });

  const updated: GMUniverse = ledgerUpdated
    ? {
        ...result.universe,
        retainedSalaryObligations: obligations,
      }
    : result.universe;

  const verified = buildRetainedPayrollBaseline(
    updated,
    teamId
  );

  if (
    verified.includedRetainedSalaryMillions !==
      result.nextBaseline.includedRetainedSalaryMillions ||
    verified.payrollMillions !==
      result.nextBaseline.payrollMillions
  ) {
    throw new Error(
      "Retained payroll accounting failed reconciliation."
    );
  }

  return {
    ...result,
    universe: updated,
    ledgerUpdated,
  };
}
