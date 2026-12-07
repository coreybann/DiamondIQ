import type { GMUniverse } from "./universeTypes";
import { executeUnclaimedRelease } from "./executeUnclaimedRelease";

export function executeRejectedReleaseWaiverClaim(
  universe: GMUniverse,
  releaseRecordId: string,
  remainingGuaranteedSalaryMillions: number | null = null
): GMUniverse {
  const record = (universe.releaseWaiverRecords ?? []).find(
    entry => entry.id === releaseRecordId
  );

  if (
    !record ||
    record.status !== "awaiting-player-decision" ||
    record.playerDecision !== "rejected"
  ) {
    throw new Error("No rejected release waiver claim to resolve.");
  }

  return executeUnclaimedRelease(
    universe,
    releaseRecordId,
    remainingGuaranteedSalaryMillions
  );
}
