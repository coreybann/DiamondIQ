import type { GMUniverse } from "./universeTypes";
import { evaluateReleaseWaiverAcquisitionFinancials } from "./evaluateReleaseWaiverAcquisitionFinancials";

export type ReleaseWaiverPayrollAllocation = {
  season: number;
  remainingContractSalaryMillions: number | null;
  currentSeasonSalaryTransferMillions: number | null;
  originatingPayrollReductionMillions: number | null;
  acquiringPayrollIncreaseMillions: number | null;
};

export type ReleaseWaiverPayrollReconciliation = {
  status:
    | "financial-review-required"
    | "payroll-allocation-required"
    | "invalid-payroll-allocation"
    | "payroll-reconciliation-calculated";
  valid: boolean;
  reason: string | null;
  releaseRecordId: string;
  season: number;
  playerId: number | null;
  originatingTeamId: number | null;
  acquiringTeamId: number | null;
  currentSeasonSalaryTransferMillions: number | null;
  originatingPayrollReductionMillions: number | null;
  acquiringPayrollIncreaseMillions: number | null;
  projectedOriginatingPayrollMillions: number | null;
  projectedAcquiringPayrollMillions: number | null;
  waiverFeeMillions: number | null;
  requiresFinancialReview: boolean;
  canExecuteAcquisition: boolean;
};

export function evaluateReleaseWaiverPayrollReconciliation(
  universe: GMUniverse,
  releaseRecordId: string,
  allocation: ReleaseWaiverPayrollAllocation
): ReleaseWaiverPayrollReconciliation {
  const financials =
    evaluateReleaseWaiverAcquisitionFinancials(
      universe,
      releaseRecordId,
      allocation.remainingContractSalaryMillions
    );

  const base: ReleaseWaiverPayrollReconciliation = {
    status: "financial-review-required",
    valid: false,
    reason: financials.reason,
    releaseRecordId,
    season: universe.season,
    playerId: financials.playerId,
    originatingTeamId: financials.originatingTeamId,
    acquiringTeamId: financials.acquiringTeamId,
    currentSeasonSalaryTransferMillions: null,
    originatingPayrollReductionMillions: null,
    acquiringPayrollIncreaseMillions: null,
    projectedOriginatingPayrollMillions: null,
    projectedAcquiringPayrollMillions: null,
    waiverFeeMillions: null,
    requiresFinancialReview: true,
    canExecuteAcquisition: false,
  };

  if (
    !financials.salaryAllocationCalculated ||
    financials.status !== "salary-allocation-calculated" ||
    financials.currentSalaryMillions === null ||
    financials.remainingContractSalaryMillions === null ||
    financials.originatingPayrollMillions === null ||
    financials.acquiringPayrollMillions === null
  ) {
    return base;
  }

  function invalid(
    reason: string
  ): ReleaseWaiverPayrollReconciliation {
    return {
      ...base,
      status: "invalid-payroll-allocation",
      reason,
    };
  }

  if (
    !Number.isInteger(allocation.season) ||
    allocation.season !== universe.season
  ) {
    return invalid(
      "Payroll allocation season does not match the franchise season."
    );
  }

  const currentSeasonTransfer =
    allocation.currentSeasonSalaryTransferMillions;

  const reduction =
    allocation.originatingPayrollReductionMillions;

  const increase =
    allocation.acquiringPayrollIncreaseMillions;

  if (
    currentSeasonTransfer === null ||
    reduction === null ||
    increase === null
  ) {
    return {
      ...base,
      status: "payroll-allocation-required",
      reason:
        "Current-season salary transfer and payroll adjustments must be established.",
    };
  }

  function validAmount(value: number): boolean {
    return Number.isFinite(value) && value >= 0;
  }

  if (
    !validAmount(currentSeasonTransfer) ||
    !validAmount(reduction) ||
    !validAmount(increase)
  ) {
    return invalid(
      "Invalid current-season salary or payroll adjustment."
    );
  }

  const tolerance = 0.000000001;

  if (
    currentSeasonTransfer >
      financials.remainingContractSalaryMillions + tolerance
  ) {
    return invalid(
      "Current-season salary transfer exceeds the remaining contractual obligation."
    );
  }

  if (
    currentSeasonTransfer >
      financials.currentSalaryMillions + tolerance
  ) {
    return invalid(
      "Current-season salary transfer exceeds the listed annual salary."
    );
  }

  if (
    reduction >
      financials.currentSalaryMillions + tolerance ||
    increase >
      financials.currentSalaryMillions + tolerance
  ) {
    return invalid(
      "Payroll adjustment exceeds the current annual salary."
    );
  }

  if (Math.abs(reduction - increase) > tolerance) {
    return invalid(
      "Payroll adjustments do not conserve the existing salary allocation."
    );
  }

  if (
    Math.abs(reduction - currentSeasonTransfer) > tolerance ||
    Math.abs(increase - currentSeasonTransfer) > tolerance
  ) {
    return invalid(
      "Payroll adjustments do not match the current-season salary transfer."
    );
  }

  if (
    reduction >
      financials.originatingPayrollMillions
  ) {
    return invalid(
      "Payroll reduction exceeds the originating organization payroll."
    );
  }

  const projectedOriginatingPayroll =
    financials.originatingPayrollMillions - reduction;

  const projectedAcquiringPayroll =
    financials.acquiringPayrollMillions + increase;

  if (
    !validAmount(projectedOriginatingPayroll) ||
    !validAmount(projectedAcquiringPayroll)
  ) {
    return invalid(
      "Projected organization payroll is invalid."
    );
  }

  return {
    ...base,
    status: "payroll-reconciliation-calculated",
    valid: true,
    reason: null,
    currentSeasonSalaryTransferMillions:
      currentSeasonTransfer,
    originatingPayrollReductionMillions:
      reduction,
    acquiringPayrollIncreaseMillions:
      increase,
    projectedOriginatingPayrollMillions:
      projectedOriginatingPayroll,
    projectedAcquiringPayrollMillions:
      projectedAcquiringPayroll,
    waiverFeeMillions:
      financials.waiverFeeMillions,
    requiresFinancialReview: true,
    canExecuteAcquisition: false,
  };
}
