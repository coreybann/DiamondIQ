import type { GMUniverse } from "./universeTypes";
import type { evaluateLeaguePlayerMarkets } from "./evaluateLeaguePlayerMarkets";
import { evaluateFranchisePlayerDecision } from "./evaluateFranchisePlayerDecision";

type LeagueMarkets = ReturnType<
  typeof evaluateLeaguePlayerMarkets
>;

export function evaluateLeaguePlayerDecisions(
  universe: GMUniverse,
  leagueMarkets: LeagueMarkets
) {
  const processedPlayers = new Set<number>();

  const decisions = leagueMarkets.markets.map(
    (market) => {
      if (processedPlayers.has(market.playerId)) {
        throw new Error(
          `Duplicate market for player ${market.playerId}.`
        );
      }

      processedPlayers.add(market.playerId);

      return evaluateFranchisePlayerDecision(
        universe,
        market
      );
    }
  );

  const accepted = decisions.filter(
    (entry) => entry.decision === "accept"
  );

  const negotiating = decisions.filter(
    (entry) => entry.decision === "negotiate"
  );

  const rejected = decisions.filter(
    (entry) => entry.decision === "reject"
  );

  const waiting = decisions.filter(
    (entry) => entry.decision === "wait"
  );

  return {
    currentDate: universe.currentDate,
    playersWithOffers: leagueMarkets.playersWithOffers,
    evaluatedPlayerCount: decisions.length,
    skippedPlayerCount: leagueMarkets.skippedPlayerCount,
    acceptanceCount: accepted.length,
    negotiationCount: negotiating.length,
    rejectionCount: rejected.length,
    waitingCount: waiting.length,
    decisions,
    accepted,
    negotiating,
    rejected,
    waiting,
    skipped: leagueMarkets.skipped,
  };
}
