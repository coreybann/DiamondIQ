import { isRosterPitcher } from "./isRosterPitcher";
import type { GMUniverse } from "./universeTypes";

export function evaluateActiveRosterEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  activeRosterLimit: number = 26
) {
  const blocked = (reason: string) => ({
    eligible: false,
    reason,
  });

  if (![26, 27, 28].includes(activeRosterLimit)) {
    return blocked("Invalid active roster limit.");
  }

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

  if (player.onActiveRoster) {
    return blocked("Player is already on the active roster.");
  }

  if (!player.onFortyMan) {
    return blocked("Player must first join the 40-man roster.");
  }

  if (
    player.rosterStatus !== "40-man" &&
    player.rosterStatus !== "minor-league"
  ) {
    return blocked("Player is not eligible for activation.");
  }

  const pendingDFA = (universe.dfaRecords ?? []).some(
    record =>
      record.playerId === playerId &&
      record.resolvedDate === null
  );

  if (pendingDFA) {
    return blocked("Player has an unresolved DFA designation.");
  }

  const options = player.minorLeagueOptions;

  if (
    player.rosterStatus === "minor-league" &&
    options?.lastOptionalAssignmentDate &&
    !options.lastRecallDate
  ) {
    const assigned = Date.parse(
      options.lastOptionalAssignmentDate
    );

    const current = Date.parse(universe.currentDate);

    if (
      !Number.isFinite(assigned) ||
      !Number.isFinite(current) ||
      current < assigned
    ) {
      return blocked("Invalid optional assignment date.");
    }

    const pitcher = isRosterPitcher(player.position);

    const minimumDays = pitcher ? 15 : 10;

    const elapsedDays =
      (current - assigned) / 86400000;

    if (elapsedDays < minimumDays) {
      return blocked(
        `Player requires ${minimumDays - Math.floor(elapsedDays)} more days before standard recall.`
      );
    }
  }

  const activeCount = universe.players.filter(
    entry =>
      entry.organizationId === teamId &&
      entry.onActiveRoster
  ).length;

  if (activeCount >= activeRosterLimit) {
    return blocked("The MLB active roster is full.");
  }

  return {
    eligible: true,
    reason: "Player is eligible for active roster activation.",
  };
}
