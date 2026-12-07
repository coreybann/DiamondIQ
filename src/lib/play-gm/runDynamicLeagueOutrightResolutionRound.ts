import {
  buildOutrightMarketValuations,
} from "./buildOutrightMarketValuations";
import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import {
  buildAIOutrightDecisionContextProvider,
} from "./buildAIOutrightDecisionContextProvider";
import {
  runLeagueOutrightResolutionRound,
} from "./runLeagueOutrightResolutionRound";

export function runDynamicLeagueOutrightResolutionRound(
  universe: GMUniverse,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  salaryRiskByPlayer: ReadonlyMap<number, number | null>
    = new Map(),
  historicalWarByPlayer: ReadonlyMap<number, number>
    = new Map(),
  humanTeamId?: number
) {
  const market = buildOutrightMarketValuations(
    universe,
    valuations,
    projections,
    historicalWarByPlayer
  );

  const contextProvider =
    buildAIOutrightDecisionContextProvider(
      market.valuations,
      projections,
      salaryRiskByPlayer
    );

  const round = runLeagueOutrightResolutionRound(
    universe,
    contextProvider,
    new Map(),
    new Map(),
    humanTeamId
  );

  return {
    ...round,
    marketValuations: market.valuations,
    generatedMarketValuationPlayerIds:
      market.generatedPlayerIds,
    missingMarketValuationPlayerIds:
      market.missingPlayerIds,
  };
}
