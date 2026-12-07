import type { GMUniverse } from "./universeTypes";

export function loadContractPayrollConfirmations(
  universe: GMUniverse
): Map<number, boolean> {
  const confirmations = new Map<number, boolean>();

  for (const player of universe.players) {
    const terms = player.contractTerms;

    if (
      player.organizationId === null ||
      !terms ||
      terms.source !== "simulated-contract" ||
      player.salaryType !== "simulated" ||
      player.salaryMillions === null ||
      !Number.isFinite(player.salaryMillions) ||
      player.salaryMillions <= 0 ||
      player.salaryMillions !== terms.annualSalaryMillions
    ) {
      continue;
    }

    const team = universe.teams.find(
      entry => entry.id === player.organizationId
    );

    if (
      !team ||
      !team.payrollKnown ||
      !team.playerIds.includes(player.id) ||
      !Number.isFinite(team.payrollMillions) ||
      team.payrollMillions < player.salaryMillions
    ) {
      continue;
    }

    const transactions = universe.transactions.filter(
      entry => entry.playerIds.includes(player.id)
    );

    const signingIndex = transactions.map(
      entry =>
        entry.type === "signing" &&
        entry.date === terms.signedDate &&
        entry.teamIds.includes(team.id)
    ).lastIndexOf(true);


    if (signingIndex < 0) {
      continue;
    }

    const subsequentChanges = transactions
      .slice(signingIndex + 1)
      .some(entry =>
        entry.type === "trade" ||
        entry.type === "release" ||
        entry.type === "signing"
      );

    if (subsequentChanges) {
      continue;
    }

    confirmations.set(player.id, true);
  }

  return confirmations;
}
