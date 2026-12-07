import type { GMUniverse } from "./universeTypes";

export function negotiateArbitrationSalary(
  universe: GMUniverse,
  teamId: number,
  recordId: string,
  teamOfferMillions: number,
  minimumSalaryMillions = 0.78
): GMUniverse {
  const records = universe.arbitrationRecords ?? [];

  const record = records.find(
    entry => entry.id === recordId
  );

  if (!record) {
    throw new Error("Arbitration record not found.");
  }

  if (record.teamId !== teamId) {
    throw new Error("Organization does not control this record.");
  }

  if (record.season !== universe.season) {
    throw new Error("Arbitration record belongs to another season.");
  }

  if (
    record.status !== "tendered" &&
    record.status !== "negotiating"
  ) {
    throw new Error("Arbitration negotiations are not available.");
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
    player.rosterStatus === "designated-for-assignment"
  ) {
    throw new Error("Player ownership or roster status is invalid.");
  }

  if (
    universe.dfaRecords?.some(entry =>
      entry.playerId === player.id &&
      entry.resolvedDate === null
    )
  ) {
    throw new Error("Player has an unresolved DFA transaction.");
  }

  if (
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0 ||
    !Number.isFinite(teamOfferMillions) ||
    teamOfferMillions < minimumSalaryMillions
  ) {
    throw new Error("Invalid arbitration salary offer.");
  }

  const projected = record.projectedSalaryMillions;
  const requested = record.playerRequestMillions;

  if (
    projected === null ||
    requested === null ||
    !Number.isFinite(projected) ||
    !Number.isFinite(requested) ||
    projected <= 0 ||
    requested < projected
  ) {
    throw new Error("Arbitration salary information requires review.");
  }

  const round = (value: number) =>
    Math.round(value * 100) / 100;

  const offer = round(teamOfferMillions);

  const accepted = offer >= projected;

  return {
    ...universe,
    arbitrationRecords: records.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: accepted
              ? "settled" as const
              : "negotiating" as const,
            teamOfferMillions: offer,
            agreedSalaryMillions: accepted
              ? offer
              : null,
            resolutionDate: accepted
              ? universe.currentDate
              : null,
          }
        : entry
    ),
  };
}
