import type { GMUniverse } from "./universeTypes";
import { evaluateMinorLeagueAssignmentEligibility } from "./evaluateMinorLeagueAssignmentEligibility";

export function evaluateMinorLeagueOptionEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  playerConsentGranted: boolean = false
) {
  const blocked = (reason: string) => ({
    eligible: false as const,
    reason,
  });

  const assignment =
    evaluateMinorLeagueAssignmentEligibility(
      universe,
      teamId,
      playerId
    );

  if (!assignment.eligible) {
    return blocked(assignment.reason);
  }

  if (!assignment.serviceTimeKnown) {
    return blocked("Player service time requires verification.");
  }

  if (
    assignment.requiresConsent &&
    !playerConsentGranted
  ) {
    return blocked("Player consent is required.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const options = player.minorLeagueOptions;

  if (
    !options ||
    options.source === "unknown" ||
    options.remainingOptionYears === null
  ) {
    return blocked("Minor league option availability is unknown.");
  }

  if (
    !Number.isSafeInteger(options.remainingOptionYears) ||
    options.remainingOptionYears < 0 ||
    !Number.isSafeInteger(options.optionalAssignmentsThisSeason) ||
    options.optionalAssignmentsThisSeason < 0 ||
    !Number.isSafeInteger(options.optionalAssignmentDaysThisSeason) ||
    options.optionalAssignmentDaysThisSeason < 0
  ) {
    return blocked("Invalid minor league option records.");
  }

  if (options.season !== universe.season) {
    return blocked("Minor league option records require seasonal reconciliation.");
  }

  if (
    options.remainingOptionYears === 0 &&
    !options.optionUsedThisSeason
  ) {
    return blocked("Player has no remaining minor league option years.");
  }

  if (options.optionalAssignmentsThisSeason >= 5) {
    return blocked("Player has reached the seasonal optional assignment limit.");
  }

  return {
    eligible: true as const,
    reason: "Player has an available minor league option.",
    remainingOptionYears: options.remainingOptionYears,
    optionUsedThisSeason: options.optionUsedThisSeason,
    optionalAssignmentsThisSeason:
      options.optionalAssignmentsThisSeason,
    remainingAssignmentsThisSeason:
      5 - options.optionalAssignmentsThisSeason,
    requiresConsent: assignment.requiresConsent,
    source: options.source,
  };
}
