import type { GMPlayer } from "./universeTypes";

export type GMArbitrationEligibilityStatus =
  | "pre-arbitration"
  | "arbitration-eligible"
  | "free-agency-service-threshold"
  | "requires-review";

export function evaluateArbitrationEligibility(
  player: GMPlayer
) {
  const serviceDays =
    player.assignmentRights?.majorLeagueServiceDays ?? null;

  const superTwo =
    player.assignmentRights?.priorSeasonSuperTwo ?? null;

  const result = (
    status: GMArbitrationEligibilityStatus,
    reason: string
  ) => ({
    status,
    reason,
    serviceDays,
    arbitrationEligible:
      status === "arbitration-eligible",
  });

  if (
    serviceDays === null ||
    !Number.isSafeInteger(serviceDays) ||
    serviceDays < 0
  ) {
    return result(
      "requires-review",
      "Valid MLB service time is unavailable."
    );
  }

  if (serviceDays >= 6 * 172) {
    return result(
      "free-agency-service-threshold",
      "Player has reached six years of MLB service."
    );
  }

  if (serviceDays >= 3 * 172) {
    return result(
      "arbitration-eligible",
      "Player has at least three years of MLB service."
    );
  }

  if (serviceDays >= 2 * 172) {
    if (superTwo === true) {
      return result(
        "arbitration-eligible",
        "Player has qualifying Super Two status."
      );
    }

    if (superTwo === null) {
      return result(
        "requires-review",
        "Super Two eligibility has not been established."
      );
    }
  }

  return result(
    "pre-arbitration",
    "Player has not reached arbitration eligibility."
  );
}
