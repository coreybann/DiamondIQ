import {
  validateDeferredElectionConfirmation,
  type GMDeferredElectionConfirmation,
} from "./validateDeferredElectionConfirmation";
import type { GMUniverse } from "./universeTypes";
import type {
  GMDeferredElectionCalendar,
} from "./evaluateDeferredOutrightElectionWindow";
import type {
  AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";
import {
  evaluateAIDeferredElectionDecision,
} from "./evaluateAIDeferredElectionDecision";
import {
  executeDeferredOutrightElection,
} from "./executeDeferredOutrightElection";

export function resolveAIDeferredElectionDecision(
  universe: GMUniverse,
  playerId: number,
  calendar: GMDeferredElectionCalendar,
  context: AIOutrightDecisionContext,
  confirmation?: GMDeferredElectionConfirmation
) {
  const decision = evaluateAIDeferredElectionDecision(
    universe,
    playerId,
    calendar,
    context
  );

  const base = {
    universe,
    playerId,
    teamId: decision.teamId,
    decision,
    executed: false,
  };

  if (decision.status === "unavailable") {
    return {
      ...base,
      status: "unavailable" as const,
    };
  }

  if (decision.status === "requires-review") {
    return {
      ...base,
      status: "requires-review" as const,
    };
  }

  if (decision.decision === "remain-with-organization") {
    return {
      ...base,
      status: "remained" as const,
    };
  }

  if (decision.decision !== "elect-free-agency") {
    throw new Error("Invalid deferred election decision.");
  }

  const approval =
    validateDeferredElectionConfirmation(confirmation);

  if (!approval.valid) {
    return {
      ...base,
      decision: {
        ...decision,
        reason: approval.reason ??
          "Deferred election confirmation required.",
      },
      status: "requires-review" as const,
    };
  }

  const updated = executeDeferredOutrightElection(
    universe,
    playerId,
    calendar,
    confirmation
  );

  return {
    ...base,
    universe: updated,
    executed: true,
    status: "elected-free-agency" as const,
  };
}
