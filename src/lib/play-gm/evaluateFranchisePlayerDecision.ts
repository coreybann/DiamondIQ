import type { GMUniverse } from "./universeTypes";
import type { evaluateValuedPlayerMarket } from "./evaluateValuedPlayerMarket";
import { getPlayerNegotiationStartDate } from "./getPlayerNegotiationStartDate";
import { evaluatePlayerContractDecision } from "./evaluatePlayerContractDecision";
import { canSignFreeAgent } from "./canSignFreeAgent";

type PlayerMarket = ReturnType<
  typeof evaluateValuedPlayerMarket
>;

export function evaluateFranchisePlayerDecision(
  universe: GMUniverse,
  market: PlayerMarket
) {
  const player = universe.players.find(
    (entry) => entry.id === market.playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  const eligibility = canSignFreeAgent(
    universe,
    player.id
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const preferred = market.preferredOffer;

  if (preferred) {
    const pending = (
      universe.contractOffers ?? []
    ).find(
      (offer) =>
        offer.id === preferred.offerId &&
        offer.playerId === player.id &&
        offer.status === "pending"
    );

    if (
      !pending ||
      pending.teamId !== preferred.teamId ||
      pending.years !== preferred.years ||
      pending.annualSalaryMillions !==
        preferred.annualSalaryMillions
    ) {
      throw new Error(
        "Preferred contract offer is no longer current."
      );
    }
  }

  const negotiationStartDate =
    getPlayerNegotiationStartDate(
      universe,
      player.id
    );

  const evaluation = evaluatePlayerContractDecision({
    playerId: player.id,
    age: player.age,
    marketAnnualSalaryMillions:
      market.marketAnnualSalaryMillions,
    negotiationStartDate:
      negotiationStartDate ?? universe.currentDate,
    currentDate: universe.currentDate,
    preferredOfferScore:
      preferred?.overallScore ?? null,
  });

  return {
    ...evaluation,
    playerName: player.name,
    position: player.position,
    negotiationStarted: negotiationStartDate !== null,
    pendingOfferCount: market.pendingOfferCount,
    preferredOfferId: preferred?.offerId ?? null,
    preferredTeamId: preferred?.teamId ?? null,
    preferredOffer: preferred,
  };
}
