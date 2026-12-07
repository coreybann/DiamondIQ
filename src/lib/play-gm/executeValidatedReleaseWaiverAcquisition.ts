import type { GMUniverse } from "./universeTypes";
import type { ReleaseWaiverFinancialVerification } from "./validateReleaseWaiverFinancialVerification";
import type { ReleaseWaiverAcquisitionAuthorization } from "./authorizeReleaseWaiverAcquisition";
import { executeReleaseWaiverAcquisition } from "./executeReleaseWaiverAcquisition";
import { validateUniverseRosters } from "./validateUniverseRosters";

export function executeValidatedReleaseWaiverAcquisition(
  universe: GMUniverse,
  releaseRecordId: string,
  verification: ReleaseWaiverFinancialVerification,
  authorization: ReleaseWaiverAcquisitionAuthorization
): GMUniverse {
  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const updated = executeReleaseWaiverAcquisition(
    universe,
    releaseRecordId,
    verification,
    authorization
  );

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  if (updated.players.length !== universe.players.length) {
    throw new Error(
      "Release waiver acquisition changed the total player count."
    );
  }

  if (updated.teams.length !== universe.teams.length) {
    throw new Error(
      "Release waiver acquisition changed the total organization count."
    );
  }

  return updated;
}
