import { calculateDFADeadline } from "./calculateDFADeadline";
import type { GMDFARecord } from "./dfaTypes";
import type { GMUniverse } from "./universeTypes";

export function designatePlayerForAssignment(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMUniverse {
  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("Organization not found.");
  }

  const player = universe.players.find(
    player => player.id === playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error(
      "Player does not belong to this organization."
    );
  }

  if (
    player.rosterStatus === "designated-for-assignment"
  ) {
    throw new Error(
      "Player is already designated for assignment."
    );
  }

  if (!player.onFortyMan) {
    throw new Error(
      "Player is not on the 40-man roster."
    );
  }

  const existingRecords = universe.dfaRecords ?? [];

  if (
    existingRecords.some(
      record =>
        record.playerId === playerId &&
        (
          record.status === "pending" ||
          record.status === "on-waivers"
        )
    )
  ) {
    throw new Error("Player already has an unresolved DFA record.");
  }

  const dfaRecord: GMDFARecord = {
    id: crypto.randomUUID(),
    playerId,
    teamId,
    designationDate: universe.currentDate,
    resolutionDeadline: calculateDFADeadline(
      universe.currentDate
    ),
    status: "pending",
    waiverStartDate: null,
    waiverDeadline: null,
    resolvedDate: null,
    acquiringTeamId: null,
    salaryMillionsAtDesignation: player.salaryMillions,
  };

  return {
    ...universe,
    dfaRecords: [...existingRecords, dfaRecord],
    players: universe.players.map(current =>
      current.id === playerId
        ? {
            ...current,
            rosterStatus: "designated-for-assignment",
            onFortyMan: false,
            onActiveRoster: false,
          }
        : current
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          `${team.name} designated ${player.name} for assignment.`,
      },
    ],
  };
}
