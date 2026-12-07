import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMBattingLineup,
  GMDefensivePosition,
} from "./teamLineupTypes";

export const GM_LINEUP_POSITIONS: readonly GMDefensivePosition[] = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
];

export function validateBattingLineup(
  universe: GMUniverse,
  teamId: number,
  lineup: GMBattingLineup,
  spring = false
): void {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown lineup organization.");
  }

  if (
    lineup.opponentHand !== "L" &&
    lineup.opponentHand !== "R"
  ) {
    throw new Error("Invalid opponent handedness.");
  }

  if (lineup.slots.length !== 9) {
    throw new Error("A batting lineup requires nine players.");
  }

  const orders = new Set<number>();
  const playerIds = new Set<number>();
  const positions = new Set<GMDefensivePosition>();

  for (const slot of lineup.slots) {
    if (
      !Number.isInteger(slot.battingOrder) ||
      slot.battingOrder < 1 ||
      slot.battingOrder > 9 ||
      orders.has(slot.battingOrder)
    ) {
      throw new Error("Invalid or duplicate batting order.");
    }

    if (playerIds.has(slot.playerId)) {
      throw new Error("Duplicate lineup player.");
    }

    if (
      !GM_LINEUP_POSITIONS.includes(slot.defensivePosition) ||
      positions.has(slot.defensivePosition)
    ) {
      throw new Error("Invalid or duplicate defensive position.");
    }

    const player = universe.players.find(
      entry => entry.id === slot.playerId
    );

    if (
      !player ||
      player.organizationId !== teamId ||
      !team.playerIds.includes(slot.playerId)
    ) {
      throw new Error("Player does not belong to lineup organization.");
    }

    const available = spring
      ? !["injured", "free-agent", "designated-for-assignment"]
          .includes(player.rosterStatus) &&
        !universe.dfaRecords?.some(record =>
          record.playerId === player.id &&
          record.resolvedDate === null
        ) &&
        universe.springTraining?.camps.find(
          camp => camp.teamId === teamId
        )?.roster.some(entry =>
          entry.playerId === player.id &&
          ["in-camp", "opening-day-roster"].includes(entry.status)
        ) === true
      : player.rosterStatus === "active" &&
        player.onActiveRoster &&
        player.onFortyMan;

    if (!available) {
      throw new Error("Player is unavailable for the active lineup.");
    }

    if (
      ["P", "SP", "RP", "CP"].includes(
        player.position.toUpperCase()
      )
    ) {
      throw new Error("Pitcher cannot occupy a standard batting slot.");
    }

    orders.add(slot.battingOrder);
    playerIds.add(slot.playerId);
    positions.add(slot.defensivePosition);
  }
}
