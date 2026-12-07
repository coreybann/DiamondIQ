import type { GMUniverse } from "./universeTypes";

export function scheduleArbitrationHearing(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): GMUniverse {
  const record = universe.arbitrationRecords?.find(
    entry => entry.id === recordId
  );

  if (
    !record ||
    record.teamId !== teamId ||
    record.season !== universe.season ||
    (
      record.status !== "tendered" &&
      record.status !== "negotiating"
    )
  ) {
    throw new Error("Invalid arbitration hearing request.");
  }

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(player.id) ||
    !player.onFortyMan ||
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment" ||
    universe.dfaRecords?.some(entry =>
      entry.playerId === player.id &&
      entry.resolvedDate === null
    )
  ) {
    throw new Error("Player is unavailable for arbitration.");
  }

  const offer = record.teamOfferMillions;
  const request = record.playerRequestMillions;

  if (
    offer === null ||
    request === null ||
    !Number.isFinite(offer) ||
    !Number.isFinite(request) ||
    offer <= 0 ||
    request < offer
  ) {
    throw new Error("Valid arbitration salary figures required.");
  }

  return {
    ...universe,
    arbitrationRecords: universe.arbitrationRecords!.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "hearing-pending" as const,
          }
        : entry
    ),
  };
}
