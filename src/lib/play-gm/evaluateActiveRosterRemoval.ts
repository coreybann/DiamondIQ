import type { GMUniverse } from "./universeTypes";

export function evaluateActiveRosterRemoval(
  universe: GMUniverse,
  teamId: number,
  playerId: number
) {
  const blocked = (reason: string) => ({
    eligible: false,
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

  if (
    !player.onActiveRoster ||
    !player.onFortyMan ||
    player.rosterStatus !== "active"
  ) {
    return blocked("Player is not on the MLB active roster.");
  }

  if ((universe.dfaRecords ?? []).some(
    record =>
      record.playerId === playerId &&
      record.resolvedDate === null
  )) {
    return blocked("Player has an unresolved DFA designation.");
  }

  return {
    eligible: true,
    reason: "Player is eligible for active roster removal.",
  };
}
