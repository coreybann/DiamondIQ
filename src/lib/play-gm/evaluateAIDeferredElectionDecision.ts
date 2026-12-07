import type { GMUniverse } from "./universeTypes";
import {
  evaluateDeferredOutrightElectionWindow,
  type GMDeferredElectionCalendar,
} from "./evaluateDeferredOutrightElectionWindow";
import type {
  AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";

export function evaluateAIDeferredElectionDecision(
  universe: GMUniverse,
  playerId: number,
  calendar: GMDeferredElectionCalendar,
  context: AIOutrightDecisionContext
) {
  const window = evaluateDeferredOutrightElectionWindow(
    universe,
    playerId,
    calendar
  );

  const {
    projectedWar,
    marketAnnualSalaryMillions,
    mlbReturnProbability,
    guaranteedSalaryAtRiskMillions,
  } = context;

  for (const value of [
    projectedWar,
    marketAnnualSalaryMillions,
    mlbReturnProbability,
    guaranteedSalaryAtRiskMillions,
  ]) {
    if (value !== null && !Number.isFinite(value)) {
      throw new Error("Invalid deferred election context.");
    }
  }

  if (
    (marketAnnualSalaryMillions !== null &&
      marketAnnualSalaryMillions < 0) ||
    (guaranteedSalaryAtRiskMillions !== null &&
      guaranteedSalaryAtRiskMillions < 0) ||
    (mlbReturnProbability !== null &&
      (mlbReturnProbability < 0 ||
        mlbReturnProbability > 1))
  ) {
    throw new Error("Invalid deferred election context.");
  }

  const base = {
    playerId,
    teamId: window.teamId,
    window,
    netMarketOpportunityMillions: null as number | null,
  };

  if (!window.canElect) {
    return {
      ...base,
      decision: null,
      status: "unavailable" as const,
      reason: "Deferred election window is unavailable.",
    };
  }

  if (
    projectedWar === null ||
    marketAnnualSalaryMillions === null ||
    mlbReturnProbability === null ||
    guaranteedSalaryAtRiskMillions === null
  ) {
    return {
      ...base,
      decision: null,
      status: "requires-review" as const,
      reason: "Incomplete player market or financial information.",
    };
  }

  const netMarketOpportunityMillions = Number(
    (
      marketAnnualSalaryMillions -
      guaranteedSalaryAtRiskMillions
    ).toFixed(6)
  );

  const shouldElect =
    projectedWar >= 0.5 &&
    netMarketOpportunityMillions >= 0.8 &&
    mlbReturnProbability < 0.65;

  return {
    ...base,
    netMarketOpportunityMillions,
    decision: shouldElect
      ? "elect-free-agency" as const
      : "remain-with-organization" as const,
    status: "evaluated" as const,
    reason: shouldElect
      ? "External market opportunity favors free agency."
      : "Current organization or financial protection favors remaining.",
  };
}
