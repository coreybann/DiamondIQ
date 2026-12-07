import type { GMUniverse } from "./universeTypes";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function synchronizeRuleFiveWaiverDisposition(
  universe: GMUniverse,
  recordId: string
): GMUniverse {
  const record = universe.dfaRecords?.find(
    entry => entry.id === recordId
  );

  if (!record) {
    throw new Error("DFA record not found.");
  }

  const obligation =
    universe.ruleFiveRosterObligations?.find(
      entry =>
        entry.playerId === record.playerId &&
        ["active", "waivers", "return-pending"]
          .includes(entry.status)
    );

  if (!obligation) return universe;

  if (
    record.status !== "claimed" &&
    record.status !== "cleared-waivers"
  ) {
    return universe;
  }

  const updated = structuredClone(universe);

  const target =
    updated.ruleFiveRosterObligations!.find(
      entry => entry.id === obligation.id
    )!;

  const player = updated.players.find(
    entry => entry.id === target.playerId
  );

  if (!player) {
    throw new Error("Restricted Rule 5 player missing.");
  }

  if (record.status === "claimed") {
    if (
      record.acquiringTeamId === null ||
      player.organizationId !== record.acquiringTeamId
    ) {
      throw new Error("Invalid Rule 5 waiver acquisition.");
    }

    target.currentOrganizationId =
      record.acquiringTeamId;

    if (
      record.acquiringTeamId ===
        target.originalOrganizationId
    ) {
      target.status = "rights-acquired";
      target.resolvedDate = updated.currentDate;
    } else {
      target.status = "active";
    }
  } else {
    if (
      player.organizationId !==
        target.currentOrganizationId ||
      player.organizationId !== record.teamId ||
      player.rosterStatus !== "designated-for-assignment" ||
      player.onFortyMan ||
      player.onActiveRoster
    ) {
      throw new Error("Invalid cleared Rule 5 roster status.");
    }

    target.status = "return-pending";
  }

  return updated;
}

export function executeRuleFiveReturn(
  universe: GMUniverse,
  recordId: string,
  originalOrganizationId: number,
  acceptReturn: boolean
): GMUniverse {
  const record = universe.dfaRecords?.find(
    entry => entry.id === recordId
  );

  if (
    !record ||
    record.status !== "cleared-waivers" ||
    record.resolvedDate !== null
  ) {
    throw new Error("Player must clear waivers before return.");
  }

  const obligation =
    universe.ruleFiveRosterObligations?.find(
      entry =>
        entry.playerId === record.playerId &&
        entry.status === "return-pending"
    );

  if (
    !obligation ||
    obligation.originalOrganizationId !==
      originalOrganizationId ||
    obligation.currentOrganizationId !== record.teamId
  ) {
    throw new Error("Invalid Rule 5 return rights.");
  }

  if (
    (universe.waiverClaims ?? []).some(
      claim =>
        claim.dfaRecordId === recordId &&
        ["pending", "awarded"].includes(claim.status)
    )
  ) {
    throw new Error("Waiver claims remain unresolved.");
  }

  const updated = structuredClone(universe);

  const target =
    updated.ruleFiveRosterObligations!.find(
      entry => entry.id === obligation.id
    )!;

  const updatedRecord =
    updated.dfaRecords!.find(
      entry => entry.id === recordId
    )!;

  const player = updated.players.find(
    entry => entry.id === record.playerId
  );

  const currentTeam = updated.teams.find(
    team => team.id === record.teamId
  );

  const originalTeam = updated.teams.find(
    team => team.id === originalOrganizationId
  );

  if (
    !player ||
    !currentTeam ||
    !originalTeam ||
    currentTeam.id === originalTeam.id ||
    player.organizationId !== currentTeam.id ||
    !currentTeam.playerIds.includes(player.id) ||
    originalTeam.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid Rule 5 return ownership.");
  }

  if (acceptReturn) {
    const salary = player.salaryMillions;

    if (
      salary === null ||
      player.salaryType !== "simulated" ||
      !Number.isFinite(salary) ||
      salary < 0 ||
      !Number.isFinite(currentTeam.payrollMillions) ||
      currentTeam.payrollMillions < salary ||
      player.contractTerms?.source !== "simulated-contract" ||
      player.contractTerms.guaranteedYears !== 1
    ) {
      throw new Error("Rule 5 return salary requires review.");
    }

    currentTeam.playerIds =
      currentTeam.playerIds.filter(
        id => id !== player.id
      );

    originalTeam.playerIds.push(player.id);

    currentTeam.payrollMillions = Number(
      (currentTeam.payrollMillions - salary).toFixed(6)
    );

    player.organizationId = originalTeam.id;
    player.rosterStatus = "minor-league";
    player.salaryMillions = null;
    player.salaryType = "unknown";
    player.contractStatus = "Minor League Contract";

    delete player.contractTerms;
    delete player.contractOption;
    delete player.minorLeagueContract;

    target.currentOrganizationId = originalTeam.id;
    target.status = "returned";

    updatedRecord.status = "traded";
    updatedRecord.acquiringTeamId = originalTeam.id;
    updatedRecord.resolvedDate = updated.currentDate;
  } else {
    // The original club declined the return offer.
    // Ordinary DFA disposition may now proceed.
    target.status = "rights-acquired";
  }

  target.resolvedDate = updated.currentDate;

  updated.transactions.push({
    id: crypto.randomUUID(),
    date: updated.currentDate,
    type: "roster-move",
    teamIds: [currentTeam.id, originalTeam.id],
    playerIds: [player.id],
    description: acceptReturn
      ? player.name +
        " returned to " +
        originalTeam.name +
        " under Rule 5 for $" +
        target.returnFeeMillions.toFixed(3) +
        "M."
      : originalTeam.name +
        " declined the Rule 5 return of " +
        player.name +
        ".",
  });

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
