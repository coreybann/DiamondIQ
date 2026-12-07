import { getRecoveredSalary } from "./getRecoveredSalary";
import { getFranchiseStartingDate } from "./getFranchiseStartingDate";
import type { GMUniverse } from "./universeTypes";

export function repairFranchisePayroll(
  universe: GMUniverse,
  dataset?: Parameters<typeof getRecoveredSalary>[5]
) {
  const startingDate = getFranchiseStartingDate(universe);

  if (
    !startingDate ||
    universe.season !== 2027 ||
    universe.currentDate !== startingDate ||
    universe.transactions.length > 0
  ) {
    return {
      universe,
      repairedCount: 0,
    };
  }

  const teamMap = new Map(
    universe.teams.map(team => [team.id, team])
  );

  let repairedCount = 0;

  const players = universe.players.map(player => {
    if (
      player.salaryMillions !== null ||
      player.salaryType !== "unknown" ||
      !player.onFortyMan ||
      player.organizationId === null
    ) {
      return player;
    }

    const team = teamMap.get(player.organizationId);

    if (!team || !team.playerIds.includes(player.id)) {
      return player;
    }

    const candidate = getRecoveredSalary(
      player.id,
      player.name,
      team.name,
      universe.season,
      startingDate,
      dataset
    );

    if (!candidate) {
      return player;
    }

    repairedCount++;

    return {
      ...player,
      salaryMillions: candidate.salaryMillions,
      salaryType: candidate.salaryType,
      contractStatus: candidate.contractStatus,
    };
  });

  if (repairedCount === 0) {
    return {
      universe,
      repairedCount: 0,
    };
  }

  const playerMap = new Map(
    players.map(player => [player.id, player])
  );

  const teams = universe.teams.map(team => {
    let payrollMillions = 0;
    let payrollKnown = true;

    for (const playerId of team.playerIds) {
      const player = playerMap.get(playerId);

      if (!player) {
        payrollKnown = false;
        continue;
      }

      if (!player.onFortyMan) continue;

      if (
        player.organizationId !== team.id ||
        player.salaryMillions === null ||
        !Number.isFinite(player.salaryMillions) ||
        player.salaryMillions < 0
      ) {
        payrollKnown = false;
        continue;
      }

      payrollMillions += player.salaryMillions;
    }

    return {
      ...team,
      payrollMillions: Number(payrollMillions.toFixed(3)),
      payrollKnown,
    };
  });

  return {
    universe: {
      ...universe,
      startingDate,
      players,
      teams,
    },
    repairedCount,
  };
}
