import type { GMUniverse } from "./universeTypes";
import {
  evaluateReleaseWaiverPayrollReconciliation,
  type ReleaseWaiverPayrollAllocation,
} from "./evaluateReleaseWaiverPayrollReconciliation";
import { evaluateReleaseWaiverAcquisitionEligibility } from "./evaluateReleaseWaiverAcquisitionEligibility";

export type ReleaseWaiverFinancialVerification = {
  releaseRecordId: string;
  winningClaimId: string;
  playerId: number;
  originatingTeamId: number;
  acquiringTeamId: number;
  season: number;
  verifiedDate: string;
  allocation: ReleaseWaiverPayrollAllocation;
  verifiedPlayerSalaryMillions: number;
  verifiedOriginatingPayrollMillions: number;
  verifiedAcquiringPayrollMillions: number;
  source: "confirmed-contract" | "simulated-contract";
  evidenceReference: string;
};

export type ReleaseWaiverFinancialVerificationResult = {
  valid: boolean;
  reason: string | null;
  requiresFinancialReview: boolean;
};

export function validateReleaseWaiverFinancialVerification(
  universe: GMUniverse,
  releaseRecordId: string,
  verification: ReleaseWaiverFinancialVerification
): ReleaseWaiverFinancialVerificationResult {
  function invalid(
    reason: string
  ): ReleaseWaiverFinancialVerificationResult {
    return {
      valid: false,
      reason,
      requiresFinancialReview: true,
    };
  }

  const eligibility =
    evaluateReleaseWaiverAcquisitionEligibility(
      universe,
      releaseRecordId
    );

  if (!eligibility.eligible) {
    return invalid(
      eligibility.reason ?? "Acquisition is ineligible."
    );
  }

  if (
    verification.releaseRecordId !== releaseRecordId ||
    verification.winningClaimId !== eligibility.winningClaimId ||
    verification.playerId !== eligibility.playerId ||
    verification.originatingTeamId !== eligibility.originatingTeamId ||
    verification.acquiringTeamId !== eligibility.acquiringTeamId
  ) {
    return invalid(
      "Financial verification does not match the selected acquisition."
    );
  }

  if (
    verification.season !== universe.season ||
    verification.allocation.season !== universe.season
  ) {
    return invalid(
      "Financial verification season does not match the franchise season."
    );
  }

  function validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const parsed = new Date(value + "T00:00:00Z");

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(verification.verifiedDate) ||
    !validDate(universe.currentDate) ||
    verification.verifiedDate !== universe.currentDate
  ) {
    return invalid(
      "Financial verification is invalid or no longer current."
    );
  }

  if (
    verification.source !== "confirmed-contract" &&
    verification.source !== "simulated-contract"
  ) {
    return invalid(
      "Unsupported financial verification source."
    );
  }

  if (
    typeof verification.evidenceReference !== "string" ||
    verification.evidenceReference.trim().length === 0
  ) {
    return invalid(
      "Financial verification requires a contract evidence reference."
    );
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

  if (
    verification.source === "confirmed-contract" &&
    player.salaryType !== "listed"
  ) {
    return invalid(
      "Confirmed contract verification requires listed salary data."
    );
  }

  if (
    verification.source === "simulated-contract" &&
    player.salaryType !== "simulated"
  ) {
    return invalid(
      "Simulated contract verification requires simulated salary data."
    );
  }

  if (
    player.salaryMillions === null ||
    !originatingTeam.payrollKnown ||
    !acquiringTeam.payrollKnown
  ) {
    return invalid(
      "Required financial information remains unknown."
    );
  }

  if (
    verification.verifiedPlayerSalaryMillions !==
      player.salaryMillions ||
    verification.verifiedOriginatingPayrollMillions !==
      originatingTeam.payrollMillions ||
    verification.verifiedAcquiringPayrollMillions !==
      acquiringTeam.payrollMillions
  ) {
    return invalid(
      "Financial information has changed since verification."
    );
  }

  const reconciliation =
    evaluateReleaseWaiverPayrollReconciliation(
      universe,
      releaseRecordId,
      verification.allocation
    );

  if (!reconciliation.valid) {
    return invalid(
      reconciliation.reason ??
        "Financial allocation reconciliation failed."
    );
  }

  return {
    valid: true,
    reason: null,
    requiresFinancialReview: true,
  };
}
