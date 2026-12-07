import { rankFranchisePlayerOffers } from "./rankFranchisePlayerOffers";
import { getPlayerNegotiationStartDate } from "./getPlayerNegotiationStartDate";
import { evaluatePlayerContractDecision } from "./evaluatePlayerContractDecision";
import { calculatePlayerSigningPriority } from "./calculatePlayerSigningPriority";
import type { AIPlayerSigningInput } from "./executeAIPlayerSigning";
import type { GMUniverse } from "./universeTypes";

export function evaluatePlayerSigningPriority(
  universe: GMUniverse,
  input: AIPlayerSigningInput
) {
  const player = universe.players.find(
    entry => entry.id === input.playerId
  );

  if (!player) {
    throw new Error("Free agent player not found.");
  }

  const rankedOffers = rankFranchisePlayerOffers(
    universe,
    input.playerId,
    input.marketYears,
    input.marketAnnualSalaryMillions,
    input.contextByTeam
  );

  const preferredOffer = rankedOffers[0] ?? null;

  const negotiationStartDate =
    getPlayerNegotiationStartDate(
      universe,
      input.playerId
    ) ?? universe.currentDate;

  const decision = evaluatePlayerContractDecision({
    playerId: input.playerId,
    age: player.age,
    marketAnnualSalaryMillions:
      input.marketAnnualSalaryMillions,
    negotiationStartDate,
    currentDate: universe.currentDate,
    preferredOfferScore:
      preferredOffer?.overallScore ?? null,
  });

  const priority = preferredOffer
    ? calculatePlayerSigningPriority({
        playerId: input.playerId,
        preferredOfferScore:
          preferredOffer.overallScore,
        acceptanceThreshold:
          decision.thresholds.acceptanceScore,
        elapsedNegotiationDays:
          decision.timing.elapsedDays,
        marketAnnualSalaryMillions:
          input.marketAnnualSalaryMillions,
        pendingOfferCount: rankedOffers.length,
      })
    : null;

  return {
    playerId: player.id,
    playerName: player.name,
    preferredOffer,
    pendingOfferCount: rankedOffers.length,
    decision,
    priority,
    priorityScore: priority?.priorityScore ?? 0,
    readyToSign: decision.decision === "accept",
  };
}
