import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import {
  loadLeagueHistoricalWar,
} from "./loadLeagueHistoricalWar";
import {
  runDynamicLeagueOutrightResolutionRound,
} from "./runDynamicLeagueOutrightResolutionRound";

export async function loadDynamicLeagueOutrightResolutionRound(
  universe: GMUniverse,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  salaryRiskByPlayer: ReadonlyMap<number, number | null>
    = new Map(),
  humanTeamId?: number
) {
  const historicalWar =
    await loadLeagueHistoricalWar(universe.season);

  const result = runDynamicLeagueOutrightResolutionRound(
    universe,
    valuations,
    projections,
    salaryRiskByPlayer,
    historicalWar,
    humanTeamId
  );

  return {
    ...result,
    historicalWarPlayerCount: historicalWar.size,
  };
}
