import type { GMUniverse } from "./universeTypes";
import type { GMDFARecord } from "./dfaTypes";
import { evaluateDFAStatus } from "./evaluateDFAStatus";
import { calculateWaiverDeadline } from "./calculateWaiverDeadline";

export function placeDFAPlayerOnWaivers(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): GMUniverse {
  const records = universe.dfaRecords ?? [];

  const record = records.find(
    entry => entry.id === recordId
  );

  if (!record) {
    throw new Error("DFA record not found.");
  }

  if (record.teamId !== teamId) {
    throw new Error("DFA record belongs to another organization.");
  }

  if (record.status !== "pending") {
    throw new Error("Only pending DFA records can enter waivers.");
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  if (!team || !player) {
    throw new Error("DFA organization or player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid DFA roster status.");
  }

  if (
    records.filter(
      entry =>
        entry.playerId === player.id &&
        (
          entry.status === "pending" ||
          entry.status === "on-waivers"
        )
    ).length !== 1 ||
    records.filter(
      entry => entry.id === recordId
    ).length !== 1
  ) {
    throw new Error("Duplicate unresolved DFA records.");
  }

  if (
    record.waiverStartDate !== null ||
    record.waiverDeadline !== null ||
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null
  ) {
    throw new Error("Invalid pending DFA record.");
  }

  const evaluation = evaluateDFAStatus(
    record,
    universe.currentDate
  );

  if (evaluation.deadlineReached) {
    throw new Error("DFA resolution deadline has been reached.");
  }

  const waiverDeadline = calculateWaiverDeadline(
    universe.currentDate
  );

  if (waiverDeadline > record.resolutionDeadline) {
    throw new Error(
      "Insufficient time to complete the waiver claim window."
    );
  }

  const updatedRecord: GMDFARecord = {
    ...record,
    status: "on-waivers",
    waiverStartDate: universe.currentDate,
    waiverDeadline,
  };

  return {
    ...universe,
    dfaRecords: records.map(entry =>
      entry.id === recordId
        ? updatedRecord
        : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [player.id],
        description:
          `${team.name} placed ${player.name} on outright waivers.`,
      },
    ],
  };
}
