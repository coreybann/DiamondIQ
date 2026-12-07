import type { GMUniverse } from "./universeTypes";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function selectMinorLeagueContract(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMUniverse {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const contract = player?.minorLeagueContract;

  if (
    !team ||
    !player ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId) ||
    player.rosterStatus !== "minor-league" ||
    player.onFortyMan ||
    player.onActiveRoster ||
    !contract ||
    contract.status !== "active" ||
    contract.teamId !== teamId ||
    contract.startSeason > universe.season ||
    contract.endSeason < universe.season
  ) {
    throw new Error(
      "Player is not eligible for minor league contract selection."
    );
  }

  if (
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an unresolved DFA.");
  }

  const fortyManCount = universe.players.filter(
    entry =>
      entry.organizationId === teamId &&
      entry.onFortyMan
  ).length;

  if (fortyManCount >= 40) {
    throw new Error("40-man roster is full.");
  }

  const salary = contract.majorLeagueSalaryMillions;

  if (!Number.isFinite(salary) || salary <= 0) {
    throw new Error("Invalid major league salary.");
  }

  if (
    !Number.isFinite(team.payrollMillions) ||
    team.payrollMillions < 0
  ) {
    throw new Error("Invalid team payroll.");
  }

  const updated = structuredClone(universe);

  const selected = updated.players.find(
    entry => entry.id === playerId
  )!;

  const organization = updated.teams.find(
    entry => entry.id === teamId
  )!;

  selected.onFortyMan = true;
  selected.onActiveRoster = false;
  selected.rosterStatus = "40-man";
  selected.salaryMillions = salary;
  selected.salaryType = "simulated";
  selected.contractStatus = "Major League Contract";

  selected.minorLeagueContract!.status = "selected";

  selected.contractTerms = {
    startSeason: updated.season,
    endSeason: updated.season,
    guaranteedYears: 1,
    annualSalaryMillions: salary,
    signedDate: updated.currentDate,
    source: "simulated-contract",
  };

  organization.payrollMillions += salary;

  updated.transactions.push({
    id: [
      "minor-contract-selection",
      updated.currentDate,
      teamId,
      playerId,
      updated.transactions.length,
    ].join("-"),
    date: updated.currentDate,
    type: "roster-move",
    teamIds: [teamId],
    playerIds: [playerId],
    description:
      organization.name +
      " selected the contract of " +
      selected.name + ".",
  });

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
