import type { GMUniverse } from "./universeTypes";

export function resolveArbitrationHearing(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): GMUniverse {
  const records = universe.arbitrationRecords ?? [];

  const record = records.find(
    entry => entry.id === recordId
  );

  if (!record) {
    throw new Error("Arbitration record not found.");
  }

  if (
    record.teamId !== teamId ||
    record.season !== universe.season
  ) {
    throw new Error("Invalid arbitration record control.");
  }

  if (record.status !== "hearing-pending") {
    throw new Error("Arbitration hearing is not pending.");
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  if (
    !team ||
    !player ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(player.id) ||
    !player.onFortyMan ||
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment"
  ) {
    throw new Error("Invalid player ownership or roster status.");
  }

  if (
    universe.dfaRecords?.some(entry =>
      entry.playerId === player.id &&
      entry.resolvedDate === null
    )
  ) {
    throw new Error("Player has an unresolved DFA transaction.");
  }

  const offer = record.teamOfferMillions;
  const request = record.playerRequestMillions;
  const projection = record.projectedSalaryMillions;

  if (
    offer === null ||
    request === null ||
    projection === null ||
    !Number.isFinite(offer) ||
    !Number.isFinite(request) ||
    !Number.isFinite(projection) ||
    offer <= 0 ||
    request <= 0 ||
    projection <= 0 ||
    offer > request
  ) {
    throw new Error("Invalid arbitration hearing salary figures.");
  }

  const teamDifference = Math.abs(
    projection - offer
  );

  const playerDifference = Math.abs(
    projection - request
  );

  const awardedSalary =
    teamDifference < playerDifference
      ? offer
      : request;

  return {
    ...universe,
    arbitrationRecords: records.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "hearing-resolved" as const,
            agreedSalaryMillions: awardedSalary,
            resolutionDate: universe.currentDate,
          }
        : entry
    ),
  };
}
