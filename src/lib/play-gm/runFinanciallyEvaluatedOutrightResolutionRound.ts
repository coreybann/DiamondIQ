import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import type {
  GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";
import {
  buildOutrightSalaryExposureIndex,
} from "./buildOutrightSalaryExposureIndex";
import {
  normalizeOutrightSalaryExposure,
} from "./normalizeOutrightSalaryExposure";
import {
  buildOutrightMarketValuations,
} from "./buildOutrightMarketValuations";
import {
  buildAIOutrightDecisionContextProvider,
} from "./buildAIOutrightDecisionContextProvider";
import {
  runLeagueOutrightResolutionRound,
} from "./runLeagueOutrightResolutionRound";

export function runFinanciallyEvaluatedOutrightResolutionRound(
  universe: GMUniverse,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWarByPlayer: ReadonlyMap<number, number>,
  protections: ReadonlyMap<
    number,
    GMOutrightContractProtection
  >,
  payrollInclusionByPlayer: ReadonlyMap<
    number,
    number | null
  > = new Map(),
  humanTeamId?: number
) {
  const market = buildOutrightMarketValuations(
    universe,
    valuations,
    projections,
    historicalWarByPlayer
  );

  const financials = buildOutrightSalaryExposureIndex(
    universe,
    protections
  );

  const normalization = normalizeOutrightSalaryExposure(
    financials.salaryRiskByPlayer,
    market.valuations
  );

  const contextProvider =
    buildAIOutrightDecisionContextProvider(
      market.valuations,
      projections,
      normalization.annualizedRiskByPlayer
    );

  const round = runLeagueOutrightResolutionRound(
    universe,
    contextProvider,
    protections,
    payrollInclusionByPlayer,
    humanTeamId
  );

  return {
    ...round,
    marketValuations: market.valuations,
    generatedMarketValuationPlayerIds:
      market.generatedPlayerIds,
    missingMarketValuationPlayerIds:
      market.missingPlayerIds,
    financials,
    normalization,
  };
}
