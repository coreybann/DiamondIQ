import type { GMUniverse } from "./universeTypes";

export function applyArbitrationSettlement(
  universe: GMUniverse,
  teamId: number,
  recordId: string,
  payrollInclusionConfirmed = false
): GMUniverse {
  const record = universe.arbitrationRecords?.find(
    entry => entry.id === recordId
  );

  if (
    !record ||
    record.teamId !== teamId ||
    record.season !== universe.season ||
    (
      record.status !== "settled" &&
      record.status !== "hearing-resolved"
    )
  ) {
    throw new Error("Invalid arbitration settlement.");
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
    throw new Error("Invalid player ownership or roster status.");
  }

  const salary = record.agreedSalaryMillions;

  if (
    salary === null ||
    !Number.isFinite(salary) ||
    salary <= 0 ||
    !record.resolutionDate ||
    record.resolutionDate > universe.currentDate
  ) {
    throw new Error("Invalid arbitration salary or resolution date.");
  }

  const transactionId = "arbitration-settlement-" + record.id;

  if (
    universe.transactions.some(
      entry => entry.id === transactionId
    )
  ) {
    return universe;
  }

  if (
    player.contractTerms &&
    player.contractTerms.endSeason >= universe.season
  ) {
    throw new Error("Player already has an active guaranteed contract.");
  }

  if (
    !payrollInclusionConfirmed ||
    player.salaryMillions === null ||
    !Number.isFinite(player.salaryMillions) ||
    player.salaryMillions < 0 ||
    player.salaryType === "unknown" ||
    player.salaryType === "projected" ||
    !team.payrollKnown ||
    !Number.isFinite(team.payrollMillions) ||
    team.payrollMillions < 0
  ) {
    throw new Error("Arbitration settlement requires financial review.");
  }

  const payroll = Math.round(
    (
      team.payrollMillions -
      player.salaryMillions +
      salary
    ) * 100
  ) / 100;

  if (!Number.isFinite(payroll) || payroll < 0) {
    throw new Error("Invalid resulting payroll.");
  }

  return {
    ...universe,
    players: universe.players.map(entry =>
      entry.id === player.id
        ? {
            ...entry,
            salaryMillions: salary,
            salaryType: "simulated" as const,
            contractStatus:
              universe.season + " arbitration / $" + salary + "M",
            contractTerms: {
              startSeason: universe.season,
              endSeason: universe.season,
              guaranteedYears: 1,
              annualSalaryMillions: salary,
              signedDate: record.resolutionDate!,
              source: "simulated-contract" as const,
            },
          }
        : entry
    ),
    teams: universe.teams.map(entry =>
      entry.id === teamId
        ? {
            ...entry,
            payrollMillions: payroll,
          }
        : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: transactionId,
        date: universe.currentDate,
        type: "signing",
        teamIds: [teamId],
        playerIds: [player.id],
        description:
          team.name + " settled arbitration with " +
          player.name + " for $" + salary + "M.",
      },
    ],
  };
}
