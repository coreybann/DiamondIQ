import type { GMPlayer } from "./universeTypes";
import {
  evaluateOutrightAssignmentRights,
} from "./evaluateOutrightAssignmentRights";

export function evaluateDeferredOutrightElection(
  player: GMPlayer
) {
  const immediate = evaluateOutrightAssignmentRights(player);

  const service =
    player.assignmentRights?.majorLeagueServiceDays ?? null;

  const previousOutrights =
    player.assignmentRights?.previousCareerOutrights ?? null;

  let canElectAfterSeason: boolean | null = null;

  if (
    (service !== null && service >= 516) ||
    (previousOutrights !== null && previousOutrights > 0)
  ) {
    canElectAfterSeason = true;
  } else if (
    service !== null &&
    service < 516 &&
    previousOutrights === 0
  ) {
    canElectAfterSeason = false;
  }

  return {
    canElectImmediately: immediate.canElectFreeAgency,
    requiresConsent: immediate.requiresConsent,
    canElectAfterSeason,
    requiresReview:
      immediate.requiresReview ||
      canElectAfterSeason === null,
  };
}
