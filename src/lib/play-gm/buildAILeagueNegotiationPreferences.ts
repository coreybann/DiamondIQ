import type { evaluateLeaguePlayerMarkets } from "./evaluateLeaguePlayerMarkets";
import type { AILeaguePlayerPreferenceContext } from "./runAILeagueNegotiationRound";

export function buildAILeagueNegotiationPreferences(
  playerMarkets: ReturnType<
    typeof evaluateLeaguePlayerMarkets
  >
): Map<number, AILeaguePlayerPreferenceContext> {
  const preferences = new Map<
    number,
    AILeaguePlayerPreferenceContext
  >();

  for (const market of playerMarkets.markets) {
    if (preferences.has(market.playerId)) {
      throw new Error(
        `Duplicate player preference context: ${market.playerId}`
      );
    }

    if (
      !Number.isInteger(market.marketYears) ||
      market.marketYears <= 0
    ) {
      throw new Error(
        `Invalid market contract length: ${market.playerId}`
      );
    }

    preferences.set(market.playerId, {
      marketYears: market.marketYears,
      contextByTeam: new Map(
        market.contextByTeam
      ),
    });
  }

  return preferences;
}
