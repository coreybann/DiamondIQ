import type { GMPlayer } from "./universeTypes";
import type {
  GMOutrightAssignmentRights,
} from "./playerAssignmentRightsTypes";

export const MLB_SERVICE_DAYS_PER_YEAR = 172;

export function evaluateOutrightAssignmentRights(
  player: GMPlayer
): GMOutrightAssignmentRights {
  const rights = player.assignmentRights;

  const serviceDays =
    rights?.majorLeagueServiceDays ?? null;

  const previousOutrights =
    rights?.previousCareerOutrights ?? null;

  const superTwo =
    rights?.priorSeasonSuperTwo ?? null;

  for (const value of [serviceDays, previousOutrights]) {
    if (
      value !== null &&
      (!Number.isSafeInteger(value) || value < 0)
    ) {
      throw new Error("Invalid player assignment rights data.");
    }
  }

  if (
    superTwo !== null &&
    typeof superTwo !== "boolean"
  ) {
    throw new Error("Invalid Super Two status.");
  }

  const serviceTimeKnown = serviceDays !== null;
  const outrightHistoryKnown = previousOutrights !== null;
  const superTwoStatusKnown = superTwo !== null;

  const requiresConsent =
    serviceDays === null
      ? null
      : serviceDays >= MLB_SERVICE_DAYS_PER_YEAR * 5;

  const hasThreeYears =
    serviceDays !== null &&
    serviceDays >= MLB_SERVICE_DAYS_PER_YEAR * 3;

  const previouslyOutrighted =
    previousOutrights !== null &&
    previousOutrights > 0;

  const canElectFreeAgency =
    hasThreeYears ||
    previouslyOutrighted ||
    superTwo === true
      ? true
      : serviceTimeKnown &&
        outrightHistoryKnown &&
        superTwoStatusKnown
        ? false
        : null;

  return {
    serviceTimeKnown,
    outrightHistoryKnown,
    superTwoStatusKnown,

    requiresConsent,
    canElectFreeAgency,

    canAssignWithoutConsentOrElection:
      requiresConsent === false &&
      canElectFreeAgency === false,

    requiresReview:
      requiresConsent === null ||
      canElectFreeAgency === null,
  };
}
