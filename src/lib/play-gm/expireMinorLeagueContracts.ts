import type { GMUniverse } from "./universeTypes";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function expireMinorLeagueContracts(
  universe: GMUniverse
): {
  universe: GMUniverse;
  expirations: number;
} {
  const updated = structuredClone(universe);

  let expirations = 0;

  for (const player of updated.players) {
    const contract = player.minorLeagueContract;

    if (
      !contract ||
      contract.status !== "active" ||
      contract.endSeason >= updated.season
    ) continue;

    if (
      player.organizationId !== contract.teamId ||
      player.rosterStatus !== "minor-league" ||
      player.onFortyMan ||
      player.onActiveRoster ||
      player.contractTerms ||
      (updated.dfaRecords ?? []).some(
        record =>
          record.playerId === player.id &&
          record.resolvedDate === null
      )
    ) {
      throw new Error(
        "Inconsistent expired minor league contract: " +
        player.id
      );
    }

    const team = updated.teams.find(
      entry => entry.id === contract.teamId
    );

    if (!team?.playerIds.includes(player.id)) {
      throw new Error(
        "Expired contract organization is unavailable."
      );
    }

    team.playerIds = team.playerIds.filter(
      id => id !== player.id
    );

    contract.status = "expired";

    player.organizationId = null;
    player.rosterStatus = "free-agent";
    player.salaryMillions = null;
    player.salaryType = "unknown";
    player.contractStatus = "Free Agent";

    updated.transactions.push({
      id: [
        "minor-contract-expiration",
        updated.currentDate,
        team.id,
        player.id,
        updated.transactions.length,
      ].join("-"),
      date: updated.currentDate,
      type: "release",
      teamIds: [team.id],
      playerIds: [player.id],
      description:
        player.name +
        "'s minor league contract with " +
        team.name + " expired.",
    });

    expirations++;
  }

  if (expirations === 0) {
    return { universe, expirations };
  }

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return { universe: updated, expirations };
}
