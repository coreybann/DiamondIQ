import type { GMUniverse } from "./universeTypes";
import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import { evaluateValuedPlayerMarket } from "./evaluateValuedPlayerMarket";

export function evaluateLeaguePlayerMarkets(
  universe: GMUniverse,
  strengths: readonly TeamPositionStrength[],
  valuations: readonly FreeAgentValuation[]
) {
  const valuationByPlayer = new Map<
    number,
    FreeAgentValuation
  >();

  for (const valuation of valuations) {
    if (valuationByPlayer.has(valuation.playerId)) {
      throw new Error(
        `Duplicate valuation for player ${valuation.playerId}.`
      );
    }

    valuationByPlayer.set(
      valuation.playerId,
      valuation
    );
  }

  const pendingOffers = (
    universe.contractOffers ?? []
  ).filter(
    (offer) => offer.status === "pending"
  );

  const playerIds = [
    ...new Set(
      pendingOffers.map((offer) => offer.playerId)
    ),
  ].sort((a, b) => a - b);

  const markets: ReturnType<
    typeof evaluateValuedPlayerMarket
  >[] = [];

  const skipped: {
    playerId: number;
    reason: string;
  }[] = [];

  for (const playerId of playerIds) {
    const valuation = valuationByPlayer.get(playerId);

    if (!valuation) {
      skipped.push({
        playerId,
        reason: "Missing free-agent valuation.",
      });

      continue;
    }

    markets.push(
      evaluateValuedPlayerMarket(
        universe,
        strengths,
        valuation
      )
    );
  }

  return {
    pendingOfferCount: pendingOffers.length,
    playersWithOffers: playerIds.length,
    evaluatedPlayerCount: markets.length,
    skippedPlayerCount: skipped.length,
    markets,
    skipped,
  };
}
