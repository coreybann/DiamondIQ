import {
  shouldUseManualManagementConfiguration,
} from "./resolveManagementConfiguration";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMLineupSlot,
  GMLineupOpponentHand,
  GMDefensivePosition,
} from "./teamLineupTypes";

import {
  GM_LINEUP_POSITIONS,
  validateBattingLineup,
} from "./validateBattingLineup";

export type GMResolvedBattingLineup = {
  opponentHand: GMLineupOpponentHand;
  slots: GMLineupSlot[];
  manualManagement: boolean;
  unavailablePlayerIds: number[];
  replacementPlayerIds: number[];
};

export function resolveTeamBattingLineup(
  universe: GMUniverse,
  teamId: number,
  opponentHand: GMLineupOpponentHand,
  automaticSlots: readonly GMLineupSlot[],
  unavailablePlayerIds: ReadonlySet<number> = new Set(),
  spring = false
): GMResolvedBattingLineup {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown batting organization.");
  }

  if (opponentHand !== "L" && opponentHand !== "R") {
    throw new Error("Invalid opponent handedness.");
  }

  const members = new Set(team.playerIds);

  const eligible = universe.players.filter(player =>
    player.organizationId === teamId &&
    members.has(player.id) &&
    (spring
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
        player.onFortyMan) &&
    !["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    ) &&
    !unavailablePlayerIds.has(player.id)
  );

  const eligibleIds = new Set(
    eligible.map(player => player.id)
  );

  const configuration =
    universe.teamLineupConfigurations?.find(
      entry => entry.teamId === teamId
    );

  const manualManagement =
    shouldUseManualManagementConfiguration(
      universe,
      teamId,
      "lineupManagement",
      configuration?.lineupManagement === "manual"
    );

  const saved = manualManagement
    ? configuration!.battingLineups.find(
        entry => entry.opponentHand === opponentHand
      )?.slots ?? []
    : [];

  const preferred = saved.length === 9
    ? saved
    : automaticSlots;

  const unavailable = [...new Set(
    preferred.filter(
      slot => !eligibleIds.has(slot.playerId)
    ).map(slot => slot.playerId)
  )];

  const used = new Set<number>();
  const positions = new Set<GMDefensivePosition>();
  const resolved = new Map<number, GMLineupSlot>();

  for (const slot of preferred) {
    if (
      !eligibleIds.has(slot.playerId) ||
      used.has(slot.playerId) ||
      !Number.isInteger(slot.battingOrder) ||
      slot.battingOrder < 1 ||
      slot.battingOrder > 9 ||
      resolved.has(slot.battingOrder) ||
      !GM_LINEUP_POSITIONS.includes(
        slot.defensivePosition
      ) ||
      positions.has(slot.defensivePosition)
    ) {
      continue;
    }

    resolved.set(slot.battingOrder, { ...slot });
    used.add(slot.playerId);
    positions.add(slot.defensivePosition);
  }

  const replacementPlayerIds: number[] = [];

  const missingPositions =
    GM_LINEUP_POSITIONS.filter(
      position => !positions.has(position)
    );

  const missingOrders = Array.from(
    { length: 9 }, (_, index) => index + 1
  ).filter(order => !resolved.has(order));

  const replacements = new Map<
    GMDefensivePosition,
    number
  >();

  const candidateIds = [...new Set([
    ...automaticSlots.map(slot => slot.playerId),
    ...eligible.map(player => player.id),
  ])];

  for (const position of missingPositions) {
    if (position === "DH") continue;

    const replacement = candidateIds.find(id => {
      const player = eligible.find(
        entry => entry.id === id
      );

      return player &&
        !used.has(id) &&
        player.position.toUpperCase() === position;
    });

    if (replacement !== undefined) {
      replacements.set(position, replacement);
      used.add(replacement);
    }
  }

  for (const position of missingPositions) {
    if (replacements.has(position)) continue;

    const replacement = candidateIds.find(id =>
      eligibleIds.has(id) && !used.has(id)
    );

    if (replacement === undefined) {
      throw new Error(
        "Insufficient available hitters for batting lineup."
      );
    }

    replacements.set(position, replacement);
    used.add(replacement);
  }

  for (const order of missingOrders) {
    const requested = preferred.find(
      slot => slot.battingOrder === order
    )?.defensivePosition;

    const position =
      requested && replacements.has(requested)
        ? requested
        : replacements.keys().next().value;

    if (position === undefined) {
      throw new Error("Unable to complete batting lineup.");
    }

    const playerId = replacements.get(position)!;

    resolved.set(order, {
      battingOrder: order,
      playerId,
      defensivePosition: position,
    });

    replacementPlayerIds.push(playerId);
    replacements.delete(position);
  }

  const slots = [...resolved.values()].sort(
    (a, b) => a.battingOrder - b.battingOrder
  );

  validateBattingLineup(
    universe, teamId, { opponentHand, slots }, spring
  );

  return {
    opponentHand,
    slots,
    manualManagement,
    unavailablePlayerIds: unavailable,
    replacementPlayerIds,
  };
}
