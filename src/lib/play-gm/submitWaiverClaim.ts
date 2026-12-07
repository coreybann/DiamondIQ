import type { GMUniverse } from "./universeTypes";
import type { GMWaiverClaim } from "./waiverTypes";
import { validateWaiverClaim } from "./validateWaiverClaim";

export type GMSubmitWaiverClaimResult = {
  universe: GMUniverse;
  claim: GMWaiverClaim;
};

export function submitWaiverClaim(
  universe: GMUniverse,
  recordId: string,
  claimingTeamId: number
): GMSubmitWaiverClaimResult {
  const eligibility = validateWaiverClaim(
    universe,
    recordId,
    claimingTeamId
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const record = (universe.dfaRecords ?? []).find(
    entry => entry.id === recordId
  );

  if (!record) {
    throw new Error("DFA record not found.");
  }

  const existingClaims = universe.waiverClaims ?? [];

  const claim: GMWaiverClaim = {
    id: crypto.randomUUID(),
    dfaRecordId: record.id,
    playerId: record.playerId,
    originatingTeamId: record.teamId,
    claimingTeamId,
    submittedDate: universe.currentDate,
    status: "pending",
    resolvedDate: null,
    resolutionReason: null,
  };

  return {
    universe: {
      ...universe,
      waiverClaims: [
        ...existingClaims,
        claim,
      ],
    },
    claim,
  };
}
