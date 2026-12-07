import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import type {
  GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";
import {
  loadLeagueHistoricalWar,
} from "./loadLeagueHistoricalWar";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "./runFinanciallyEvaluatedOutrightResolutionRound";

export async function loadFinanciallyEvaluatedOutrightResolutionRound(
  universe: GMUniverse,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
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
  const historicalWar =
    await loadLeagueHistoricalWar(universe.season);

  const result =
    runFinanciallyEvaluatedOutrightResolutionRound(
      universe,
      valuations,
      projections,
      historicalWar,
      protections,
    payrollInclusionByPlayer,
    humanTeamId
  );

  return {
    ...result,
    historicalWarPlayerCount: historicalWar.size,
  };
}
