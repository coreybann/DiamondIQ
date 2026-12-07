import type { GMUniverse } from "./universeTypes";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function activateContractExtensions(
  universe: GMUniverse
): {
  universe: GMUniverse;
  activations: number;
} {
  const due = (
    universe.contractExtensionOffers ?? []
  ).filter(
    offer =>
      offer.status === "accepted" &&
      offer.activatedSeason === undefined &&
      offer.startSeason <= universe.season
  );

  if (due.length === 0) {
    return {
      universe,
      activations: 0,
    };
  }

  const updated = structuredClone(universe);

  let activations = 0;

  for (const original of due) {
    const offer = updated.contractExtensionOffers!.find(
      entry => entry.id === original.id
    )!;

    if (offer.startSeason !== updated.season) {
      throw new Error("Overdue contract extension requires review.");
    }

    if (
      !Number.isSafeInteger(offer.years) ||
      offer.years < 1 ||
      offer.years > 15 ||
      !Number.isFinite(offer.annualSalaryMillions) ||
      offer.annualSalaryMillions <= 0
    ) {
      throw new Error("Invalid extension commitment.");
    }

    const player = updated.players.find(
      entry => entry.id === offer.playerId
    );

    const team = updated.teams.find(
      entry => entry.id === player?.organizationId
    );

    if (
      !player ||
      !team ||
      !team.playerIds.includes(player.id) ||
      !player.onFortyMan ||
      player.rosterStatus === "free-agent" ||
      player.rosterStatus === "designated-for-assignment" ||
      player.minorLeagueContract?.status === "active"
    ) {
      throw new Error("Extension ownership or roster requires review.");
    }

    if (
      player.contractTerms &&
      player.contractTerms.endSeason >= updated.season
    ) {
      throw new Error("Extension overlaps existing guaranteed contract.");
    }

    if (
      player.contractOption &&
      (
        player.contractOption.status === "pending" ||
        player.contractOption.status === "exercised"
      ) &&
      player.contractOption.optionYear >= updated.season
    ) {
      throw new Error("Extension overlaps existing contract option.");
    }

    if (
      !Number.isFinite(team.payrollMillions) ||
      team.payrollMillions < 0
    ) {
      throw new Error("Team payroll requires review.");
    }

    const previousSalary = player.salaryMillions;

    if (
      previousSalary !== null &&
      (
        !Number.isFinite(previousSalary) ||
        previousSalary < 0
      )
    ) {
      throw new Error("Existing player salary requires review.");
    }

    const nextPayroll =
      team.payrollMillions -
      (previousSalary ?? 0) +
      offer.annualSalaryMillions;

    if (!Number.isFinite(nextPayroll) || nextPayroll < 0) {
      throw new Error("Extension payroll adjustment requires review.");
    }

    team.payrollMillions = Number(
      nextPayroll.toFixed(3)
    );

    if (previousSalary === null) {
      team.payrollKnown = false;
    }

    player.salaryMillions = offer.annualSalaryMillions;
    player.salaryType = "simulated";
    player.contractStatus = "Major League Contract";

    player.contractTerms = {
      startSeason: offer.startSeason,
      endSeason: offer.startSeason + offer.years - 1,
      guaranteedYears: offer.years,
      annualSalaryMillions: offer.annualSalaryMillions,
      signedDate: offer.decisionDate ?? offer.offeredDate,
      source: "simulated-contract",
    };

    if (
      player.contractOption &&
      player.contractOption.optionYear < updated.season
    ) {
      delete player.contractOption;
    }

    offer.activatedSeason = updated.season;

    updated.transactions.push({
      id: crypto.randomUUID(),
      date: updated.currentDate,
      type: "roster-move",
      teamIds: [team.id],
      playerIds: [player.id],
      description:
        player.name + "'s contract extension with " +
        team.name + " took effect for the " +
        updated.season + " season.",
    });

    activations++;
  }

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return {
    universe: updated,
    activations,
  };
}
