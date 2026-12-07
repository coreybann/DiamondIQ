import type { GMUniverse } from "./universeTypes";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "./runFinanciallyEvaluatedOutrightResolutionRound";
import {
  evaluateHumanOutrightDecisions,
} from "./evaluateHumanOutrightDecisions";
import {
  evaluateOutrightCalendarAdvancement,
} from "./evaluateOutrightCalendarAdvancement";

type FinancialInputs = Parameters<
  typeof runFinanciallyEvaluatedOutrightResolutionRound
>;

export function runDailyOutrightResolution(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: FinancialInputs[1],
  projections: FinancialInputs[2],
  historicalWarByPlayer: FinancialInputs[3],
  protections: FinancialInputs[4],
  payrollInclusionByPlayer: FinancialInputs[5] = new Map()
) {
  const before = evaluateHumanOutrightDecisions(
    universe,
    humanTeamId
  );

  const round = runFinanciallyEvaluatedOutrightResolutionRound(
    universe,
    valuations,
    projections,
    historicalWarByPlayer,
    protections,
    payrollInclusionByPlayer,
    humanTeamId
  );

  const after = evaluateHumanOutrightDecisions(
    round.universe,
    humanTeamId
  );

  const tomorrow = new Date(
    Date.parse(universe.currentDate + "T00:00:00Z") +
    86400000
  ).toISOString().slice(0, 10);

  const advancement = evaluateOutrightCalendarAdvancement(
    round.universe,
    humanTeamId,
    tomorrow
  );

  return {
    ...round,
    humanTeamId,
    processedDate: universe.currentDate,
    humanDecisionsBefore: before,
    humanDecisionsAfter: after,
    nextDayAdvancement: advancement,
    canAdvanceToNextDay: advancement.canAdvance,
    requiresHumanAttention: after.requiresImmediateAttention,
    requiresAIReview:
      round.summary.requiresReview > 0 ||
      round.summary.executionErrors > 0 ||
      round.summary.deadlineExpired >
        round.results.filter(
          result =>
            result.teamId === humanTeamId &&
            result.status === "deadline-expired"
        ).length ||
      round.summary.consentRefused > 0,
  };
}
