import type { GMUniverse } from "./universeTypes";
import { evaluateWaiverWindow } from "./evaluateWaiverWindow";

export function clearPlayerWaivers(
  universe: GMUniverse,
  recordId: string
): GMUniverse {
  const records = (universe.dfaRecords ?? []).filter(
    record => record.id === recordId
  );

  if (records.length !== 1) {
    throw new Error("Missing or duplicate DFA record.");
  }

  const record = records[0];

  if (record.status !== "on-waivers") {
    throw new Error("Player is not currently on waivers.");
  }

  const window = evaluateWaiverWindow(
    record,
    universe.currentDate
  );

  if (!window.readyForResolution) {
    throw new Error("Waiver claim window has not closed.");
  }

  const claims = (universe.waiverClaims ?? []).filter(
    claim => claim.dfaRecordId === recordId
  );

  if (
    claims.some(claim => claim.status === "pending")
  ) {
    throw new Error(
      "Pending waiver claims must be resolved first."
    );
  }

  if (
    claims.some(claim => claim.status === "awarded")
  ) {
    throw new Error(
      "Player already has an awarded waiver claim."
    );
  }

  const team = universe.teams.find(
    entry => entry.id === record.teamId
  );

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  if (!team || !player) {
    throw new Error("Missing originating team or player.");
  }

  if (
    player.organizationId !== team.id ||
    !team.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Inconsistent DFA roster status.");
  }

  if (
    universe.teams.some(
      entry =>
        entry.id !== team.id &&
        entry.playerIds.includes(player.id)
    )
  ) {
    throw new Error("Conflicting player ownership.");
  }

  return {
    ...universe,

    dfaRecords: universe.dfaRecords!.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "cleared-waivers",
          }
        : entry
    ),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [team.id],
        playerIds: [player.id],
        description:
          `${player.name} cleared waivers and remains ` +
          `with ${team.name} pending final disposition.`,
      },
    ],
  };
}
