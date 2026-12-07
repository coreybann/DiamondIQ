import type { GMUniverse } from "./universeTypes";

export function evaluateMinorLeagueAssignmentEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number
) {
  const blocked = (reason: string) => ({
    eligible: false as const,
    reason,
  });

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    return blocked("Organization not found.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    return blocked("Player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return blocked("Player belongs to another organization.");
  }

  if (!player.onFortyMan) {
    return blocked("Player is not on the 40-man roster.");
  }

  if (player.rosterStatus === "minor-league") {
    return blocked("Player is already assigned to the minor leagues.");
  }

  if (
    player.rosterStatus !== "active" &&
    player.rosterStatus !== "40-man"
  ) {
    return blocked("Player is not eligible for an optional assignment.");
  }

  if (
    player.onActiveRoster !==
    (player.rosterStatus === "active")
  ) {
    return blocked("Player has inconsistent active roster status.");
  }

  if ((universe.dfaRecords ?? []).some(
    record =>
      record.playerId === playerId &&
      record.resolvedDate === null
  )) {
    return blocked("Player has an unresolved DFA designation.");
  }

  const serviceDays =
    player.assignmentRights?.majorLeagueServiceDays;

  const serviceTimeKnown =
    typeof serviceDays === "number" &&
    Number.isSafeInteger(serviceDays) &&
    serviceDays >= 0;

  const requiresConsent = serviceTimeKnown
    ? serviceDays >= 5 * 172
    : null;

  return {
    eligible: true as const,
    reason: "Player meets structural assignment requirements.",
    serviceTimeKnown,
    requiresConsent,
    requiresOptionReview: true,
  };
}
