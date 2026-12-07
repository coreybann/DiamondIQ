import type { GMUniverse } from "./universeTypes";

import type {
  GMMinorLeagueContractOffer,
} from "./minorLeagueContractTypes";

import {
  evaluateMinorLeagueContractEligibility,
} from "./evaluateMinorLeagueContractEligibility";

export function validateMinorLeagueContractOffer(
  universe: GMUniverse,
  offer: GMMinorLeagueContractOffer,
  minimumMajorLeagueSalaryMillions: number
): void {
  if (
    !Number.isFinite(minimumMajorLeagueSalaryMillions) ||
    minimumMajorLeagueSalaryMillions <= 0
  ) {
    throw new Error("Invalid major league minimum salary.");
  }

  if (
    !Number.isSafeInteger(offer.playerId) ||
    offer.playerId <= 0 ||
    !Number.isSafeInteger(offer.teamId) ||
    offer.teamId <= 0
  ) {
    throw new Error("Invalid player or organization identifier.");
  }

  const eligibility = evaluateMinorLeagueContractEligibility(
    universe,
    offer.playerId,
    offer.teamId
  );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ?? "Player is not eligible."
    );
  }

  if (
    !Number.isFinite(offer.minorLeagueSalaryMillions) ||
    offer.minorLeagueSalaryMillions <= 0
  ) {
    throw new Error("Invalid minor league salary.");
  }

  if (
    !Number.isFinite(offer.majorLeagueSalaryMillions) ||
    offer.majorLeagueSalaryMillions <
      minimumMajorLeagueSalaryMillions
  ) {
    throw new Error(
      "Major league salary is below the applicable minimum or invalid."
    );
  }

  if (
    offer.minorLeagueSalaryMillions >
    offer.majorLeagueSalaryMillions
  ) {
    throw new Error(
      "Minor league salary cannot exceed the major league salary."
    );
  }

  if (typeof offer.nonRosterInvitation !== "boolean") {
    throw new Error("Invalid non-roster invitation setting.");
  }
}
