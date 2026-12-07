import type { GMUniverse } from "./universeTypes";

import { estimatePlayerSalaryReserve } from "./estimatePlayerSalaryReserve";

export function estimateUnknownPayrollReserve(
  universe: GMUniverse,
  teamId: number
) {
  const team = universe.teams.find(t => t.id === teamId);

  if (!team) {
    throw new Error("Team not found.");
  }

  const playerMap = new Map(
    universe.players.map(player => [player.id, player])
  );

  const unknownPlayers = [];

  let knownSalaryCount = 0;
  let knownPayrollMillions = 0;

  for (const playerId of team.playerIds) {
    const player = playerMap.get(playerId);

    if (!player || player.organizationId !== teamId) {
      throw new Error("Invalid roster ownership.");
    }

    const hasPayrollObligation =
      player.onFortyMan ||
      player.rosterStatus === "designated-for-assignment";

    if (!hasPayrollObligation) continue;

    if (
      player.salaryMillions === null ||
      player.salaryType === "unknown"
    ) {
      const estimate = estimatePlayerSalaryReserve(player.age);

      unknownPlayers.push({
        playerId: player.id,
        playerName: player.name,
        reserveMillions: estimate.reserveMillions,
        category: estimate.category,
      });

      continue;
    }

    if (
      !Number.isFinite(player.salaryMillions) ||
      player.salaryMillions < 0
    ) {
      throw new Error("Invalid player salary.");
    }

    knownSalaryCount++;
    knownPayrollMillions += player.salaryMillions;
  }

  const reserveMillions = Number(
    unknownPlayers.reduce(
      (total, player) => total + player.reserveMillions,
      0
    ).toFixed(3)
  );

  const rosterCount =
    knownSalaryCount + unknownPlayers.length;

  return {
    teamId,
    knownSalaryCount,
    unknownSalaryCount: unknownPlayers.length,
    knownPayrollMillions: Number(
      knownPayrollMillions.toFixed(3)
    ),
    reserveMillions,
    estimatedPayrollMillions: Number(
      (knownPayrollMillions + reserveMillions).toFixed(3)
    ),
    salaryCoveragePercent:
      rosterCount > 0
        ? Number(
            ((knownSalaryCount / rosterCount) * 100).toFixed(2)
          )
        : 100,
    unknownPlayers,
    provisional: unknownPlayers.length > 0,
  };
}
