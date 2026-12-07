import {
  runFinanciallyEvaluatedDeferredElectionRound,
} from "./runFinanciallyEvaluatedDeferredElectionRound";
import {
  loadLeagueHistoricalWar,
} from "./loadLeagueHistoricalWar";

type Inputs = Parameters<
  typeof runFinanciallyEvaluatedDeferredElectionRound
>;

export async function loadFinanciallyEvaluatedDeferredElectionRound(
  universe: Inputs[0],
  calendarProvider: Inputs[1],
  valuations: Inputs[2],
  projections: Inputs[3],
  protections: Inputs[5],
  payrollInclusionByPlayer: Inputs[6] = new Map(),
  confirmations: Inputs[7] = new Map()
) {
  const historicalWar = await loadLeagueHistoricalWar(
    universe.season
  );

  const round =
    runFinanciallyEvaluatedDeferredElectionRound(
      universe,
      calendarProvider,
      valuations,
      projections,
      historicalWar,
      protections,
      payrollInclusionByPlayer,
      confirmations
    );

  return {
    ...round,
    historicalWarPlayerCount: historicalWar.size,
  };
}
