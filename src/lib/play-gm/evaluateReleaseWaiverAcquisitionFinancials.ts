import type { GMUniverse } from "./universeTypes";
import { calculateReleaseWaiverSalaryAllocation } from "./calculateReleaseWaiverSalaryAllocation";
import { evaluateReleaseWaiverAcquisitionEligibility } from "./evaluateReleaseWaiverAcquisitionEligibility";

export type ReleaseWaiverAcquisitionFinancialStatus =
  | "ineligible"
  | "invalid-financial-data"
  | "unknown-financial-data"
  | "allocation-review-required"
  | "invalid-salary-allocation"
  | "salary-allocation-calculated";

export type ReleaseWaiverAcquisitionFinancialEvaluation = {
  status: ReleaseWaiverAcquisitionFinancialStatus;
  eligible: boolean;
  financialDataKnown: boolean;
  requiresFinancialReview: boolean;
  canExecuteAcquisition: boolean;
  reason: string;
  playerId: number | null;
  originatingTeamId: number | null;
  acquiringTeamId: number | null;
  winningClaimId: string | null;
  currentSalaryMillions: number | null;
  remainingContractSalaryMillions: number | null;
  waiverFeeMillions: number | null;
  salaryAllocationCalculated: boolean;
  originatingPayrollMillions: number | null;
  acquiringPayrollMillions: number | null;
  originatingPayrollKnown: boolean;
  acquiringPayrollKnown: boolean;
  originatingRetainedSalaryMillions: number | null;
  acquiringSalaryObligationMillions: number | null;
  projectedOriginatingPayrollMillions: number | null;
  projectedAcquiringPayrollMillions: number | null;
};

export function evaluateReleaseWaiverAcquisitionFinancials(
  universe: GMUniverse,
  releaseRecordId: string,
  remainingContractSalaryMillions: number | null = null
): ReleaseWaiverAcquisitionFinancialEvaluation {
  const eligibility =
    evaluateReleaseWaiverAcquisitionEligibility(
      universe,
      releaseRecordId
    );

  const base: ReleaseWaiverAcquisitionFinancialEvaluation = {
    status: "ineligible",
    eligible: false,
    financialDataKnown: false,
    requiresFinancialReview: false,
    canExecuteAcquisition: false,
    reason: eligibility.reason ?? "",
    playerId: eligibility.playerId,
    originatingTeamId: eligibility.originatingTeamId,
    acquiringTeamId: eligibility.acquiringTeamId,
    winningClaimId: eligibility.winningClaimId,
    currentSalaryMillions: null,
    remainingContractSalaryMillions: null,
    waiverFeeMillions: null,
    salaryAllocationCalculated: false,
    originatingPayrollMillions: null,
    acquiringPayrollMillions: null,
    originatingPayrollKnown: false,
    acquiringPayrollKnown: false,
    originatingRetainedSalaryMillions: null,
    acquiringSalaryObligationMillions: null,
    projectedOriginatingPayrollMillions: null,
    projectedAcquiringPayrollMillions: null,
  };

  if (
    !eligibility.eligible ||
    eligibility.playerId === null ||
    eligibility.originatingTeamId === null ||
    eligibility.acquiringTeamId === null ||
    eligibility.winningClaimId === null
  ) {
    return base;
  }

  const player = universe.players.find(
    entry => entry.id === eligibility.playerId
  )!;

  const originatingTeam = universe.teams.find(
    entry => entry.id === eligibility.originatingTeamId
  )!;

  const acquiringTeam = universe.teams.find(
    entry => entry.id === eligibility.acquiringTeamId
  )!;

  function validAmount(value: number): boolean {
    return Number.isFinite(value) && value >= 0;
  }

  const salary = player.salaryMillions;

  const financials: ReleaseWaiverAcquisitionFinancialEvaluation = {
    ...base,
    eligible: true,
    requiresFinancialReview: true,
    currentSalaryMillions:
      salary !== null && validAmount(salary)
        ? salary
        : null,
    originatingPayrollMillions:
      originatingTeam.payrollKnown &&
      validAmount(originatingTeam.payrollMillions)
        ? originatingTeam.payrollMillions
        : null,
    acquiringPayrollMillions:
      acquiringTeam.payrollKnown &&
      validAmount(acquiringTeam.payrollMillions)
        ? acquiringTeam.payrollMillions
        : null,
    originatingPayrollKnown:
      originatingTeam.payrollKnown &&
      validAmount(originatingTeam.payrollMillions),
    acquiringPayrollKnown:
      acquiringTeam.payrollKnown &&
      validAmount(acquiringTeam.payrollMillions),
  };

  if (
    (salary !== null && !validAmount(salary)) ||
    !validAmount(originatingTeam.payrollMillions) ||
    !validAmount(acquiringTeam.payrollMillions)
  ) {
    return {
      ...financials,
      status: "invalid-financial-data",
      reason:
        "Invalid player salary or organization payroll information.",
    };
  }

  if (
    salary === null ||
    player.salaryType === "unknown" ||
    !originatingTeam.payrollKnown ||
    !acquiringTeam.payrollKnown
  ) {
    return {
      ...financials,
      status: "unknown-financial-data",
      reason:
        "Player salary or organization payroll information remains unknown.",
    };
  }

  if (player.salaryType === "projected") {
    return {
      ...financials,
      status: "unknown-financial-data",
      reason:
        "Projected salary does not establish a confirmed contract obligation.",
    };
  }

  if (
    player.salaryType !== "listed" &&
    player.salaryType !== "simulated"
  ) {
    return {
      ...financials,
      status: "unknown-financial-data",
      reason:
        "Player salary classification requires financial review.",
    };
  }

  if (remainingContractSalaryMillions === null) {
    return {
      ...financials,
      status: "allocation-review-required",
      financialDataKnown: true,
      reason:
        "Existing salary and payroll information is available, but the remaining contractual salary obligation is unknown.",
    };
  }

  const allocation =
    calculateReleaseWaiverSalaryAllocation(
      remainingContractSalaryMillions
    );

  if (!allocation.valid) {
    return {
      ...financials,
      status: "invalid-salary-allocation",
      financialDataKnown: true,
      reason:
        allocation.reason ??
        "Invalid release waiver salary allocation.",
    };
  }

  return {
    ...financials,
    status: "salary-allocation-calculated",
    financialDataKnown: true,
    salaryAllocationCalculated: true,
    remainingContractSalaryMillions:
      allocation.remainingSalaryMillions,
    originatingRetainedSalaryMillions:
      allocation.originatingRemainingSalaryMillions,
    acquiringSalaryObligationMillions:
      allocation.acquiringRemainingSalaryMillions,
    waiverFeeMillions:
      allocation.waiverFeeMillions,
    requiresFinancialReview: true,
    canExecuteAcquisition: false,
    reason:
      "Remaining salary allocation calculated. Contract verification and annual payroll reconciliation remain required.",
  };
}
