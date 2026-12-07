import type { GMUniverse } from "./universeTypes";
import { evaluateReleaseWaiverAcquisitionEligibility } from "./evaluateReleaseWaiverAcquisitionEligibility";
import {
  validateReleaseWaiverFinancialVerification,
  type ReleaseWaiverFinancialVerification,
} from "./validateReleaseWaiverFinancialVerification";
import { evaluateReleaseWaiverPayrollReconciliation } from "./evaluateReleaseWaiverPayrollReconciliation";

export type ReleaseWaiverAcquisitionReadiness = {
  status:
    | "ineligible"
    | "financial-verification-required"
    | "invalid-financial-verification"
    | "payroll-reconciliation-failed"
    | "structurally-ready";
  structurallyReady: boolean;
  canExecuteAcquisition: boolean;
  requiresFinancialReview: boolean;
  reason: string | null;
  releaseRecordId: string;
  playerId: number | null;
  originatingTeamId: number | null;
  acquiringTeamId: number | null;
  winningClaimId: string | null;
  receivingFortyManCount: number | null;
  projectedOriginatingPayrollMillions: number | null;
  projectedAcquiringPayrollMillions: number | null;
  remainingContractSalaryMillions: number | null;
  currentSeasonSalaryTransferMillions: number | null;
  waiverFeeMillions: number | null;
};

export function evaluateReleaseWaiverAcquisitionReadiness(
  universe: GMUniverse,
  releaseRecordId: string,
  verification: ReleaseWaiverFinancialVerification | null = null
): ReleaseWaiverAcquisitionReadiness {
  const eligibility =
    evaluateReleaseWaiverAcquisitionEligibility(
      universe,
      releaseRecordId
    );

  const base: ReleaseWaiverAcquisitionReadiness = {
    status: "ineligible",
    structurallyReady: false,
    canExecuteAcquisition: false,
    requiresFinancialReview: true,
    reason: eligibility.reason,
    releaseRecordId,
    playerId: eligibility.playerId,
    originatingTeamId: eligibility.originatingTeamId,
    acquiringTeamId: eligibility.acquiringTeamId,
    winningClaimId: eligibility.winningClaimId,
    receivingFortyManCount:
      eligibility.receivingFortyManCount,
    projectedOriginatingPayrollMillions: null,
    projectedAcquiringPayrollMillions: null,
    remainingContractSalaryMillions: null,
    currentSeasonSalaryTransferMillions: null,
    waiverFeeMillions: null,
  };

  if (!eligibility.eligible) {
    return base;
  }

  if (verification === null) {
    return {
      ...base,
      status: "financial-verification-required",
      reason:
        "Release waiver acquisition requires financial verification.",
    };
  }

  const validation =
    validateReleaseWaiverFinancialVerification(
      universe,
      releaseRecordId,
      verification
    );

  if (!validation.valid) {
    return {
      ...base,
      status: "invalid-financial-verification",
      reason: validation.reason,
    };
  }

  const reconciliation =
    evaluateReleaseWaiverPayrollReconciliation(
      universe,
      releaseRecordId,
      verification.allocation
    );

  if (
    !reconciliation.valid ||
    reconciliation.projectedOriginatingPayrollMillions === null ||
    reconciliation.projectedAcquiringPayrollMillions === null ||
    reconciliation.currentSeasonSalaryTransferMillions === null ||
    reconciliation.waiverFeeMillions === null ||
    verification.allocation.remainingContractSalaryMillions === null
  ) {
    return {
      ...base,
      status: "payroll-reconciliation-failed",
      reason:
        reconciliation.reason ??
        "Required payroll reconciliation information is incomplete.",
    };
  }

  return {
    ...base,
    status: "structurally-ready",
    structurallyReady: true,
    canExecuteAcquisition: false,
    requiresFinancialReview: true,
    reason:
      "Structural acquisition requirements are satisfied. Financial authorization remains required.",
    projectedOriginatingPayrollMillions:
      reconciliation.projectedOriginatingPayrollMillions,
    projectedAcquiringPayrollMillions:
      reconciliation.projectedAcquiringPayrollMillions,
    remainingContractSalaryMillions:
      verification.allocation.remainingContractSalaryMillions,
    currentSeasonSalaryTransferMillions:
      reconciliation.currentSeasonSalaryTransferMillions,
    waiverFeeMillions:
      reconciliation.waiverFeeMillions,
  };
}
