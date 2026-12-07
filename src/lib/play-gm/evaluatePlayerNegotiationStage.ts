import { generatePlayerNegotiationTiming } from "./generatePlayerNegotiationTiming";
import { calculateNegotiationElapsedDays } from "./calculateNegotiationElapsedDays";

export type PlayerNegotiationStage =
  | "exploring-market"
  | "active-negotiations"
  | "decision-window"
  | "extended-negotiations";

export function evaluatePlayerNegotiationStage(
  playerId: number,
  age: number | null,
  marketAnnualSalaryMillions: number,
  negotiationStartDate: string,
  currentDate: string
) {
  const timing = generatePlayerNegotiationTiming(
    playerId,
    age,
    marketAnnualSalaryMillions
  );

  const elapsedDays = calculateNegotiationElapsedDays(
    negotiationStartDate,
    currentDate
  );

  const stage: PlayerNegotiationStage =
    elapsedDays < timing.minimumWaitDays
      ? "exploring-market"
      : elapsedDays < timing.preferredDecisionDays
        ? "active-negotiations"
        : elapsedDays < timing.extendedDecisionDays
          ? "decision-window"
          : "extended-negotiations";

  return {
    ...timing,
    negotiationStartDate,
    currentDate,
    elapsedDays,
    stage,
    daysUntilActiveNegotiations: Math.max(
      0,
      timing.minimumWaitDays - elapsedDays
    ),
    daysUntilDecisionWindow: Math.max(
      0,
      timing.preferredDecisionDays - elapsedDays
    ),
    daysUntilExtendedNegotiations: Math.max(
      0,
      timing.extendedDecisionDays - elapsedDays
    ),
    canConsiderAcceptance:
      stage !== "exploring-market",
    preferredDecisionWindowReached:
      elapsedDays >= timing.preferredDecisionDays,
  };
}
