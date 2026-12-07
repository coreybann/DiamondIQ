import { evaluatePlayerSigningPriority } from "./evaluatePlayerSigningPriority";
import {
  executeAIPlayerSigning,
  type AIPlayerSigningInput,
} from "./executeAIPlayerSigning";

import type { GMUniverse } from "./universeTypes";

export type AILeagueSigningInputProvider = (
  universe: GMUniverse,
  playerId: number
) => AIPlayerSigningInput | null;

export function runAILeagueSigningRound(
  universe: GMUniverse,
  humanTeamId: number,
  getSigningInput: AILeagueSigningInputProvider
) {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human-controlled team not found.");
  }

  const pendingOffers = (
    universe.contractOffers ?? []
  ).filter(
    offer => offer.status === "pending"
  );

  const playerIds = Array.from(
    new Set(
      pendingOffers.map(offer => offer.playerId)
    )
  ).sort((a, b) => a - b);

  const signingPriorities = playerIds.map(
    playerId => {
      const input = getSigningInput(
        universe,
        playerId
      );

      if (input && input.playerId !== playerId) {
        throw new Error(
          "Signing evaluation player ID mismatch."
        );
      }

      const evaluation = input
        ? evaluatePlayerSigningPriority(
            universe,
            input
          )
        : null;

      return {
        playerId,
        readyToSign:
          evaluation?.readyToSign ?? false,
        priorityScore:
          evaluation?.priorityScore ?? 0,
      };
    }
  ).sort(
    (a, b) =>
      Number(b.readyToSign) -
        Number(a.readyToSign) ||
      b.priorityScore - a.priorityScore ||
      a.playerId - b.playerId
  );

  let updatedUniverse = universe;

  const results: ReturnType<
    typeof executeAIPlayerSigning
  >[] = [];

  const skipped: {
    playerId: number;
    reason: string;
  }[] = [];

  for (const { playerId } of signingPriorities) {
    const input = getSigningInput(
      updatedUniverse,
      playerId
    );

    if (!input) {
      skipped.push({
        playerId,
        reason: "Signing evaluation context unavailable.",
      });

      continue;
    }

    if (input.playerId !== playerId) {
      throw new Error(
        "Signing evaluation player ID mismatch."
      );
    }

    const result = executeAIPlayerSigning(
      updatedUniverse,
      humanTeamId,
      input
    );

    results.push(result);

    if (result.signed) {
      updatedUniverse = result.universe;
    }
  }

  const signed = results.filter(
    result => result.signed
  );

  const unsigned = results.filter(
    result => !result.signed
  );

  const signingTeamIds = new Set(
    signed.map(
      result => result.preferredOffer!.teamId
    )
  );

  return {
    universe: updatedUniverse,
    humanTeamId,
    currentDate: universe.currentDate,
    pendingOfferCount: pendingOffers.length,
    playersWithOffers: playerIds.length,
    signingPriorities,
    evaluatedCount: results.length,
    signedCount: signed.length,
    unsignedCount: unsigned.length,
    skippedCount: skipped.length,
    teamsCompletingSignings: signingTeamIds.size,
    results,
    signed,
    unsigned,
    skipped,
  };
}
