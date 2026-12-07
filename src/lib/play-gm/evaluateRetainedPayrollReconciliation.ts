import type { GMUniverse } from "./universeTypes";
import {
  evaluateTeamRetainedSalary,
} from "./evaluateTeamRetainedSalary";

export type GMRetainedPayrollBaseline = {
  season: number;
  payrollMillions: number;
  includedRetainedSalaryMillions: number | null;
};

export function evaluateRetainedPayrollReconciliation(
  universe: GMUniverse,
  teamId: number,
  baseline?: GMRetainedPayrollBaseline
) {
  const retained = evaluateTeamRetainedSalary(
    universe,
    teamId
  );

  const team = universe.teams.find(
    entry => entry.id === teamId
  )!;

  const base = {
    teamId,
    season: universe.season,
    existingPayrollMillions: team.payrollMillions,
    knownRetainedSalaryMillions:
      retained.knownRetainedSalaryMillions,
    knownFutureSalaryMillions:
      retained.knownFutureSalaryMillions,
    unresolvedObligationIds:
      retained.unresolvedObligationIds,
  };

  if (baseline !== undefined) {
    if (baseline.season !== universe.season) {
      throw new Error("Payroll baseline season mismatch.");
    }

    if (
      !Number.isFinite(baseline.payrollMillions) ||
      baseline.payrollMillions < 0
    ) {
      throw new Error("Invalid payroll baseline.");
    }

    if (
      Math.abs(
        baseline.payrollMillions - team.payrollMillions
      ) > 0.000001
    ) {
      throw new Error("Payroll baseline is outdated.");
    }

    const included =
      baseline.includedRetainedSalaryMillions;

    if (
      included !== null &&
      (
        !Number.isFinite(included) ||
        included < 0 ||
        included > baseline.payrollMillions
      )
    ) {
      throw new Error("Invalid included retained salary.");
    }
  }

  const included =
    baseline?.includedRetainedSalaryMillions ?? null;

  if (
    included === null ||
    !retained.retainedSalaryComplete
  ) {
    return {
      ...base,
      includedRetainedSalaryMillions: included,
      payrollAdjustmentMillions: null,
      reconciledPayrollMillions: null,
      canReconcile: false,
      status: "requires-review" as const,
    };
  }

  const adjustment = Number(
    (
      retained.knownRetainedSalaryMillions -
      included
    ).toFixed(6)
  );

  const reconciled = Number(
    (team.payrollMillions + adjustment).toFixed(6)
  );

  if (!Number.isFinite(reconciled) || reconciled < 0) {
    throw new Error("Invalid reconciled payroll.");
  }

  return {
    ...base,
    includedRetainedSalaryMillions: included,
    payrollAdjustmentMillions: adjustment,
    reconciledPayrollMillions: reconciled,
    canReconcile: true,
    status: adjustment === 0
      ? "unchanged" as const
      : "adjustment-required" as const,
  };
}
