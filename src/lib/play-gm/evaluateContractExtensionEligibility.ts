import type { GMUniverse } from "./universeTypes";

import type {
  GMContractExtensionEligibility,
} from "./contractExtensionTypes";

export function evaluateContractExtensionEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMContractExtensionEligibility {
  const reject = (
    reason: string
  ): GMContractExtensionEligibility => ({
    eligible: false,
    reason,
  });

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    return reject("Organization not found.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    return reject("Player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return reject("Player is not controlled by this organization.");
  }

  if (player.rosterStatus === "free-agent") {
    return reject("Free agents require a free agent contract.");
  }

  if (
    player.rosterStatus === "designated-for-assignment" ||
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    return reject("Player has an unresolved DFA.");
  }

  if (player.minorLeagueContract?.status === "active") {
    return reject("Player has an active minor league contract.");
  }

  if (!player.onFortyMan) {
    return reject("Player is not on the MLB 40-man roster.");
  }

  const terms = player.contractTerms;

  if (
    terms &&
    (
      !Number.isInteger(terms.startSeason) ||
      !Number.isInteger(terms.endSeason) ||
      terms.endSeason < terms.startSeason ||
      !Number.isFinite(terms.annualSalaryMillions) ||
      terms.annualSalaryMillions < 0
    )
  ) {
    return reject("Existing contract terms require review.");
  }

  if (
    (universe.contractExtensionOffers ?? []).some(
      offer =>
        offer.playerId === playerId &&
        (
          offer.status === "pending" ||
          offer.status === "countered"
        )
    )
  ) {
    return reject("Player already has an active extension negotiation.");
  }

  return {
    eligible: true,
    reason: null,
  };
}
