import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { buildAILeagueSigningInputProvider } from "./buildAILeagueSigningInputProvider";
import { executeAIPlayerSigning } from "./executeAIPlayerSigning";
import { acceptAndSignFreeAgent } from "./acceptAndSignFreeAgent";
import { resolveContractOffer } from "./resolveContractOffer";

export function resolveHumanFreeAgentOffers(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  const getInput = buildAILeagueSigningInputProvider(
    valuations,
    projections
  );

  let current = universe;
  let signedCount = 0;
  let rejectedCount = 0;

  const playerIds = [...new Set(
    (universe.contractOffers ?? [])
      .filter(offer =>
        offer.teamId === humanTeamId &&
        !isManagementActionAuthorized(universe, humanTeamId, offer.teamId, "freeAgentSignings", "ai") &&
        offer.status === "pending"
      )
      .map(offer => offer.playerId)
  )].sort((a, b) => a - b);

  for (const playerId of playerIds) {
    const input = getInput(current, playerId);

    if (!input) continue;

    const evaluation = executeAIPlayerSigning(
      current,
      humanTeamId,
      input
    );

    const preferred = evaluation.preferredOffer;

    if (!preferred ||
        preferred.teamId !== humanTeamId) {
      continue;
    }

    if (evaluation.decision.decision === "reject") {
      current = resolveContractOffer(
        current,
        preferred.offerId,
        "rejected"
      );

      rejectedCount++;
      continue;
    }

    if (evaluation.decision.decision !== "accept") {
      continue;
    }

    const rosterCount = current.players.filter(
      player =>
        player.organizationId === humanTeamId &&
        player.onFortyMan
    ).length;

    if (rosterCount >= 40) continue;

    try {
      current = acceptAndSignFreeAgent(
        current,
        preferred.offerId
      );

      signedCount++;
    } catch (error) {
      // Preserve pending offers when existing signing
      // validations prevent contract completion.
      console.warn(
        "Human free agent signing deferred:",
        playerId,
        error instanceof Error ? error.message : error
      );
    }
  }

  return {
    universe: current,
    signedCount,
    rejectedCount,
  };
}
