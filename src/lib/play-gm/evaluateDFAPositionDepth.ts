import type { GMUniverse } from "./universeTypes";
import { getMinimumRosterPositionDepth } from "./getMinimumRosterPositionDepth";

function positionGroup(position: string): string {
  const normalized = position.trim().toUpperCase();

  switch (normalized) {
    case "LF":
    case "CF":
    case "RF":
    case "OF":
      return "OF";

    case "CP":
      return "RP";

    default:
      return normalized;
  }
}

export function evaluateDFAPositionDepth(
  universe: GMUniverse,
  teamId: number,
  outgoingPlayerId: number,
  incomingPosition: string
) {
  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("Organization not found.");
  }

  const roster = universe.players.filter(
    player =>
      player.organizationId === teamId &&
      team.playerIds.includes(player.id) &&
      player.onFortyMan &&
      player.rosterStatus !== "designated-for-assignment"
  );

  const outgoing = roster.find(
    player => player.id === outgoingPlayerId
  );

  if (!outgoing) {
    throw new Error(
      "Outgoing player is not on the organization's 40-man roster."
    );
  }

  if (!incomingPosition.trim()) {
    throw new Error("Invalid incoming player position.");
  }

  const outgoingGroup = positionGroup(outgoing.position);
  const incomingGroup = positionGroup(incomingPosition);

  const groups = new Set([
    outgoingGroup,
    incomingGroup,
  ]);

  const pitchers = ["SP", "RP", "P"];
  const infielders = ["1B", "2B", "3B", "SS", "IF"];

  if (
    pitchers.includes(outgoingGroup) ||
    pitchers.includes(incomingGroup)
  ) {
    groups.add("P");
  }

  if (
    infielders.includes(outgoingGroup) ||
    infielders.includes(incomingGroup)
  ) {
    groups.add("IF");
  }

  function matchesGroup(
    position: string,
    group: string
  ): boolean {
    const normalized = positionGroup(position);

    if (group === "P") {
      return pitchers.includes(normalized);
    }

    if (group === "IF") {
      return infielders.includes(normalized);
    }

    return normalized === group;
  }

  const depthEvaluations = [...groups].map(group => {
    const minimumDepth =
      getMinimumRosterPositionDepth(group);

    const currentDepth = roster.filter(
      player => matchesGroup(player.position, group)
    ).length;

    const outgoingCount =
      matchesGroup(outgoing.position, group) ? 1 : 0;

    const incomingCount =
      matchesGroup(incomingPosition, group) ? 1 : 0;

    const projectedDepth =
      currentDepth - outgoingCount + incomingCount;

    const currentShortage = Math.max(
      0,
      minimumDepth - currentDepth
    );

    const projectedShortage = Math.max(
      0,
      minimumDepth - projectedDepth
    );

    return {
      position: group,
      minimumDepth,
      currentDepth,
      projectedDepth,
      currentShortage,
      projectedShortage,
      protected:
        projectedShortage > currentShortage,
    };
  });

  const violations = depthEvaluations.filter(
    evaluation => evaluation.protected
  );

  return {
    teamId,
    outgoingPlayerId,
    outgoingPosition: outgoing.position,
    incomingPosition,
    canRemovePlayer: violations.length === 0,
    depthEvaluations,
    violations,
    reason:
      violations.length === 0
        ? "Positional depth remains acceptable."
        : `Removal would worsen depth at ${
            violations.map(entry => entry.position).join(", ")
          }.`,
  };
}
