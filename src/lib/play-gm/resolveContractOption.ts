import type { GMUniverse } from "./universeTypes";

export function resolveContractOption(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  decision: "exercise" | "decline",
  playerConsentGranted = false
): GMUniverse {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (
    !team ||
    !player ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error("Invalid player ownership.");
  }

  if (
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment" ||
    universe.dfaRecords?.some(record =>
      record.playerId === playerId &&
      record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an ineligible roster status.");
  }

  const option = player.contractOption;
  const terms = player.contractTerms;

  if (!option || !terms) {
    throw new Error("Confirmed contract terms and option required.");
  }

  if (
    option.playerId !== playerId ||
    option.teamId !== teamId ||
    option.status !== "pending"
  ) {
    throw new Error("Invalid or resolved contract option.");
  }

  if (
    decision !== "exercise" &&
    decision !== "decline"
  ) {
    throw new Error("Invalid option decision.");
  }

  if (
    option.optionYear !== universe.season ||
    option.optionYear !== terms.endSeason + 1
  ) {
    throw new Error("Contract option is not due.");
  }

  if (option.optionType === "opt-out") {
    throw new Error("Opt-out decisions require separate processing.");
  }

  if (
    option.optionType === "player" ||
    (
      option.optionType === "mutual" &&
      decision === "exercise"
    )
  ) {
    if (!playerConsentGranted) {
      throw new Error("Player authorization required.");
    }
  }

  if (option.buyoutMillions !== 0) {
    throw new Error("Contract buyout requires financial review.");
  }

  const salary = option.optionSalaryMillions;

  if (
    decision === "exercise" &&
    (
      salary === null ||
      !Number.isFinite(salary) ||
      salary <= 0
    )
  ) {
    throw new Error("Invalid option salary.");
  }

  const exercising = decision === "exercise";
  let payrollAdjustment = 0;

  if (exercising) {
    if (
      player.salaryMillions === null ||
      !Number.isFinite(player.salaryMillions) ||
      player.salaryMillions < 0 ||
      player.salaryType === "unknown" ||
      player.salaryType === "projected" ||
      !team.payrollKnown ||
      !Number.isFinite(team.payrollMillions) ||
      team.payrollMillions < 0
    ) {
      throw new Error(
        "Contract option requires financial review."
      );
    }

    payrollAdjustment =
      salary! - player.salaryMillions;

    if (
      !Number.isFinite(
        team.payrollMillions + payrollAdjustment
      ) ||
      team.payrollMillions + payrollAdjustment < 0
    ) {
      throw new Error("Invalid resulting team payroll.");
    }
  }

  return {
    ...universe,
    teams: universe.teams.map(entry =>
      entry.id === teamId && exercising
        ? {
            ...entry,
            payrollMillions: Math.round(
              (entry.payrollMillions + payrollAdjustment) * 100
            ) / 100,
          }
        : entry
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
          team.name + " recorded " +
          (exercising ? "exercise" : "decline") +
          " of " + player.name + "'s " +
          option.optionYear + " " +
          option.optionType + " option" +
          (exercising ? " at $" + salary + "M." : "."),
      },
    ],
    players: universe.players.map(entry =>
      entry.id === playerId
        ? {
            ...entry,
            salaryMillions: exercising
              ? salary!
              : entry.salaryMillions,
            salaryType: exercising
              ? "simulated" as const
              : entry.salaryType,
            contractStatus: exercising
              ? option.optionYear +
                " option exercised / $" + salary + "M"
              : entry.contractStatus,
            contractOption: {
              ...option,
              status: decision === "exercise"
                ? "exercised" as const
                : "declined" as const,
              decisionDate: universe.currentDate,
            },
            contractTerms: decision === "exercise"
              ? {
                  ...terms,
                  endSeason: option.optionYear,
                  guaranteedYears: terms.guaranteedYears + 1,
                  annualSalaryMillions: salary!,
                }
              : terms,
          }
        : entry
    ),
  };
}
