import type { GMUniverse } from "./universeTypes";
import type { ReleaseWaiverFinancialVerification } from "./validateReleaseWaiverFinancialVerification";
import { evaluateReleaseWaiverAcquisitionReadiness } from "./evaluateReleaseWaiverAcquisitionReadiness";

export type ReleaseWaiverAcquisitionAuthorization = {
  id: string;
  releaseRecordId: string;
  authorizedDate: string;
  authorizedSeason: number;
  reviewReference: string;
  verification: ReleaseWaiverFinancialVerification;
};

export type ReleaseWaiverAuthorizationValidation = {
  valid: boolean;
  reason: string | null;
};

export function authorizeReleaseWaiverAcquisition(
  universe: GMUniverse,
  releaseRecordId: string,
  verification: ReleaseWaiverFinancialVerification,
  reviewReference: string
): ReleaseWaiverAcquisitionAuthorization {
  if (
    typeof reviewReference !== "string" ||
    reviewReference.trim().length === 0
  ) {
    throw new Error(
      "Acquisition authorization requires a financial review reference."
    );
  }

  const readiness =
    evaluateReleaseWaiverAcquisitionReadiness(
      universe,
      releaseRecordId,
      verification
    );

  if (!readiness.structurallyReady) {
    throw new Error(
      readiness.reason ??
        "Release waiver acquisition is not structurally ready."
    );
  }

  return {
    id: crypto.randomUUID(),
    releaseRecordId,
    authorizedDate: universe.currentDate,
    authorizedSeason: universe.season,
    reviewReference: reviewReference.trim(),
    verification: structuredClone(verification),
  };
}

export function validateReleaseWaiverAcquisitionAuthorization(
  universe: GMUniverse,
  releaseRecordId: string,
  authorization: ReleaseWaiverAcquisitionAuthorization,
  verification: ReleaseWaiverFinancialVerification
): ReleaseWaiverAuthorizationValidation {
  function invalid(
    reason: string
  ): ReleaseWaiverAuthorizationValidation {
    return {
      valid: false,
      reason,
    };
  }

  if (
    typeof authorization.id !== "string" ||
    authorization.id.trim().length === 0
  ) {
    return invalid("Invalid acquisition authorization identifier.");
  }

  if (
    authorization.releaseRecordId !== releaseRecordId
  ) {
    return invalid(
      "Authorization belongs to a different release waiver acquisition."
    );
  }

  if (
    authorization.authorizedDate !== universe.currentDate ||
    authorization.authorizedSeason !== universe.season
  ) {
    return invalid(
      "Acquisition authorization is no longer current."
    );
  }

  if (
    typeof authorization.reviewReference !== "string" ||
    authorization.reviewReference.trim().length === 0
  ) {
    return invalid(
      "Acquisition authorization lacks a financial review reference."
    );
  }

  const approved = authorization.verification;

  if (
    approved.releaseRecordId !== verification.releaseRecordId ||
    approved.winningClaimId !== verification.winningClaimId ||
    approved.playerId !== verification.playerId ||
    approved.originatingTeamId !== verification.originatingTeamId ||
    approved.acquiringTeamId !== verification.acquiringTeamId ||
    approved.season !== verification.season ||
    approved.verifiedDate !== verification.verifiedDate ||
    approved.source !== verification.source ||
    approved.evidenceReference !== verification.evidenceReference ||
    approved.verifiedPlayerSalaryMillions !==
      verification.verifiedPlayerSalaryMillions ||
    approved.verifiedOriginatingPayrollMillions !==
      verification.verifiedOriginatingPayrollMillions ||
    approved.verifiedAcquiringPayrollMillions !==
      verification.verifiedAcquiringPayrollMillions
  ) {
    return invalid(
      "Financial verification differs from the authorized information."
    );
  }

  const approvedAllocation = approved.allocation;
  const currentAllocation = verification.allocation;

  if (
    approvedAllocation.season !== currentAllocation.season ||
    approvedAllocation.remainingContractSalaryMillions !==
      currentAllocation.remainingContractSalaryMillions ||
    approvedAllocation.currentSeasonSalaryTransferMillions !==
      currentAllocation.currentSeasonSalaryTransferMillions ||
    approvedAllocation.originatingPayrollReductionMillions !==
      currentAllocation.originatingPayrollReductionMillions ||
    approvedAllocation.acquiringPayrollIncreaseMillions !==
      currentAllocation.acquiringPayrollIncreaseMillions
  ) {
    return invalid(
      "Salary or payroll allocation differs from the authorized information."
    );
  }

  const readiness =
    evaluateReleaseWaiverAcquisitionReadiness(
      universe,
      releaseRecordId,
      verification
    );

  if (!readiness.structurallyReady) {
    return invalid(
      readiness.reason ??
        "Acquisition no longer satisfies readiness requirements."
    );
  }

  return {
    valid: true,
    reason: null,
  };
}
