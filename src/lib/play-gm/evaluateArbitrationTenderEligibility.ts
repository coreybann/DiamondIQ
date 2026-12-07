import type { GMUniverse } from "./universeTypes";
import { evaluateArbitrationEligibility } from "./evaluateArbitrationEligibility";

export type ArbitrationContractControl =
  | "renewable"
  | "guaranteed"
  | "unknown";

export function evaluateArbitrationTenderEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  contractControl: ArbitrationContractControl
) {
  const blocked = (reason: string) => ({
    eligible: false as const,
    reason,
  });

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    return blocked("Organization not found.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    return blocked("Player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return blocked(
      "Player is not controlled by this organization."
    );
  }

  if (
    !player.onFortyMan ||
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment"
  ) {
    return blocked(
      "Player does not have an eligible roster status."
    );
  }

  const pendingDFA = universe.dfaRecords?.some(
    record =>
      record.playerId === playerId &&
      record.resolvedDate === null
  );

  if (pendingDFA) {
    return blocked(
      "Player has an unresolved DFA transaction."
    );
  }

  if (contractControl === "guaranteed") {
    return blocked(
      "Player has an existing guaranteed contract."
    );
  }

  if (contractControl !== "renewable") {
    return blocked(
      "Contract control requires review."
    );
  }

  const eligibility =
    evaluateArbitrationEligibility(player);

  if (!eligibility.arbitrationEligible) {
    return blocked(eligibility.reason);
  }

  return {
    eligible: true as const,
    playerId,
    teamId,
    season: universe.season,
    serviceDays: eligibility.serviceDays,
    canTender: true,
    canNonTender: true,
    reason:
      "Player is eligible for an arbitration tender decision.",
  };
}
