import type {
  DeferredElectionConfirmationIndex,
} from "./runLeagueDeferredElectionRound";
import {
  buildDeferredElectionMarketValuations,
} from "./buildDeferredElectionMarketValuations";
import type { GMUniverse } from "./universeTypes";
import {
  buildAIOutrightDecisionContextProvider,
} from "./buildAIOutrightDecisionContextProvider";
import {
  runLeagueDeferredElectionRound,
  type DeferredElectionCalendarProvider,
} from "./runLeagueDeferredElectionRound";

type Valuations = Parameters<
  typeof buildAIOutrightDecisionContextProvider
>[0];

type Projections = Parameters<
  typeof buildAIOutrightDecisionContextProvider
>[1];

export function runDynamicDeferredElectionRound(
  universe: GMUniverse,
  calendarProvider: DeferredElectionCalendarProvider,
  valuations: Valuations,
  projections: Projections,
  annualizedSalaryRiskByPlayer:
    ReadonlyMap<number, number | null> = new Map(),
  historicalWarByPlayer:
    ReadonlyMap<number, number> = new Map(),
  confirmations: DeferredElectionConfirmationIndex = new Map()
) {
  const market = buildDeferredElectionMarketValuations(
    universe,
    valuations,
    projections,
    historicalWarByPlayer
  );

  const contextProvider =
    buildAIOutrightDecisionContextProvider(
      market.valuations,
      projections,
      annualizedSalaryRiskByPlayer
    );

  const round = runLeagueDeferredElectionRound(
    universe,
    calendarProvider,
    contextProvider,
    confirmations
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
