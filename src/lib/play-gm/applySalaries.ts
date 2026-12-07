import { getRecoveredSalary } from "./getRecoveredSalary";
import {
  getTeamSalaryRecords,
  getTeamSalaryProjections,
} from "../teamPayroll";

import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import { recoverArbitrationEstimates } from "./recoverArbitrationEstimates";

export function applySalaries(
  universe: GMUniverse,
  dataset?: Parameters<typeof getRecoveredSalary>[5]
): GMUniverse {
  const playersById = new Map<number, GMPlayer>(
    universe.players.map((player) => [
      player.id,
      { ...player },
    ])
  );

  const recoveredEstimates =
    universe.season === 2027
      ? recoverArbitrationEstimates(
          universe.players,
          universe.teams
        )
      : [];

  const recoveredById = new Map(
    recoveredEstimates.map((estimate) => [
      estimate.playerId,
      estimate.salaryMillions,
    ])
  );

  const teams = universe.teams.map((team) => {
    // Minor-league players belong to the organization but
    // do not automatically count toward the MLB payroll.
    const rosterIds = team.playerIds.filter((playerId) => {
      const player = playersById.get(playerId);
      return player?.onFortyMan === true;
    });

    const salaries = getTeamSalaryRecords(
      team.abbreviation,
      universe.season,
      rosterIds, universe.startingDate ?? universe.currentDate);

    const projections =
      universe.season === 2027
        ? getTeamSalaryProjections(
            team.abbreviation,
            rosterIds, universe.startingDate ?? universe.currentDate)
        : [];

    const listedById = new Map(
      salaries
        .filter(
          (record) =>
            record.mlbPlayerId !== null &&
            record.salaryMillions !== null &&
            Number.isFinite(record.salaryMillions) &&
            record.salaryMillions >= 0 &&
            record.salaryStatus === "salary_listed"
        )
        .map((record) => [
          record.mlbPlayerId as number,
          record,
        ])
    );

    const projectedById = new Map(
      projections.map((record) => [
        record.mlbPlayerId,
        record,
      ])
    );

    let payrollMillions = 0;
    let payrollKnown = true;

    for (const playerId of rosterIds) {
      const player = playersById.get(playerId);

      if (!player) {
        throw new Error(
          `Missing player ${playerId} for ${team.name}.`
        );
      }

      const listed = listedById.get(playerId);
      const projected = projectedById.get(playerId);
      const recovered = recoveredById.get(playerId);

      const recoveredSalary = getRecoveredSalary(
        player.id,
        player.name,
        team.name,
        universe.season,
        universe.startingDate ?? universe.currentDate,
        dataset
      );

      if (listed) {
        player.salaryMillions = listed.salaryMillions;
        player.salaryType = "listed";
        player.contractStatus = listed.contractStatus;
      } else if (recoveredSalary) {
        player.salaryMillions = recoveredSalary.salaryMillions;
        player.salaryType = recoveredSalary.salaryType;
        player.contractStatus = recoveredSalary.contractStatus;
      } else if (projected) {
        player.salaryMillions =
          projected.estimatedSalaryMillions;
        player.salaryType = "projected";
        player.contractStatus =
          projected.category === "arbitration"
            ? "Arbitration projection"
            : "Pre-arbitration projection";
      } else if (recovered !== undefined) {
        player.salaryMillions = recovered;
        player.salaryType = "projected";
        player.contractStatus = "Recovered arbitration estimate";
      } else {
        player.salaryMillions = null;
        player.salaryType = "unknown";
        player.contractStatus = "Unknown";
        payrollKnown = false;
      }

      if (player.salaryMillions !== null) {
        payrollMillions += player.salaryMillions;
      }
    }

    return {
      ...team,
      payrollMillions:
        Math.round(payrollMillions * 1000) / 1000,
      payrollKnown,
    };
  });

  return {
    ...universe,
    teams,
    players: universe.players.map(
      (player) => playersById.get(player.id)!
    ),
  };
}
