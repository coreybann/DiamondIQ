import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMMinorLeagueContractEligibility,
} from "./minorLeagueContractTypes";

export function evaluateMinorLeagueContractEligibility(
  universe: GMUniverse,
  playerId: number,
  teamId: number
): GMMinorLeagueContractEligibility {
  function reject(
    reason: string
  ): GMMinorLeagueContractEligibility {
    return { eligible: false, reason };
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    return reject("Unknown signing organization.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    return reject("Unknown free agent.");
  }

  if (
    player.organizationId !== null ||
    player.rosterStatus !== "free-agent"
  ) {
    return reject("Player is not an available free agent.");
  }

  if (player.onFortyMan || player.onActiveRoster) {
    return reject("Player has an inconsistent roster assignment.");
  }

  if (
    universe.teams.some(
      entry => entry.playerIds.includes(playerId)
    )
  ) {
    return reject("Player remains assigned to an organization.");
  }

  if (
    player.minorLeagueContract?.status === "active"
  ) {
    return reject("Player already has an active minor league contract.");
  }

  if (
    universe.dfaRecords?.some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    return reject("Player has an unresolved DFA transaction.");
  }

  if (
    player.contractTerms &&
    player.contractTerms.endSeason >= universe.season
  ) {
    return reject("Existing contract terms require resolution.");
  }

  return {
    eligible: true,
    reason: null,
  };
}
