import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import {
  submitRankedAIContractOffer,
  type RankedAIContractInput,
} from "./submitRankedAIContractOffer";
import { canSignFreeAgent } from "./canSignFreeAgent";
import type { GMUniverse } from "./universeTypes";

export function runAITeamOfferRound(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  targets: readonly RankedAIContractInput[],
  maxOffers = 3
) {
  if (!isManagementActionAuthorized(universe, humanTeamId, teamId, "freeAgentSignings", "ai")) {
    throw new Error("Cannot automate the human-controlled team.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("AI team not found.");
  }

  if (!Number.isInteger(maxOffers) || maxOffers < 0) {
    throw new Error("Invalid maximum offer count.");
  }

  let updatedUniverse = universe;

  const results: ReturnType<
    typeof submitRankedAIContractOffer
  >[] = [];

  const skipped: {
    playerId: number;
    reason: string;
  }[] = [];

  let submittedCount = 0;
  const processedPlayers = new Set<number>();

  for (const target of targets) {
    if (submittedCount >= maxOffers) break;

    if (processedPlayers.has(target.playerId)) {
      continue;
    }

    processedPlayers.add(target.playerId);

    const existingOffer = (
      updatedUniverse.contractOffers ?? []
    ).some(
      offer =>
        offer.teamId === teamId &&
        offer.playerId === target.playerId &&
        offer.status === "pending"
    );

    if (existingOffer) {
      skipped.push({
        playerId: target.playerId,
        reason: "Existing pending offer.",
      });
      continue;
    }

    const eligibility = canSignFreeAgent(
      updatedUniverse,
      target.playerId
    );

    if (!eligibility.eligible) {
      skipped.push({
        playerId: target.playerId,
        reason: eligibility.reason,
      });
      continue;
    }

    const result = submitRankedAIContractOffer(
      updatedUniverse,
      humanTeamId,
      teamId,
      target
    );

    results.push(result);

    if (result.submitted) {
      updatedUniverse = result.universe;
      submittedCount++;
    }
  }

  return {
    universe: updatedUniverse,
    teamId,
    submittedCount,
    attemptedCount: results.length,
    skippedCount: skipped.length,
    results,
    skipped,
  };
}
