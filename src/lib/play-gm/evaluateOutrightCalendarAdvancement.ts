import type { GMUniverse } from "./universeTypes";
import {
  evaluateHumanDFADecisions,
} from "./evaluateHumanDFADecisions";

export function evaluateOutrightCalendarAdvancement(
  universe: GMUniverse,
  humanTeamId: number,
  targetDate: string
) {
  const timestamp = Date.parse(targetDate + "T00:00:00Z");

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== targetDate
  ) {
    throw new Error("Invalid target simulation date.");
  }

  const monitoring = evaluateHumanDFADecisions(
    universe,
    humanTeamId
  );

  if (targetDate < universe.currentDate) {
    throw new Error("Cannot advance simulation backward.");
  }

  const blockingDecisions = monitoring.decisions.filter(
    decision => decision.actionDeadline < targetDate
  );

  const earliestDeadline =
    blockingDecisions[0]?.actionDeadline ?? null;

  const canAdvance = blockingDecisions.length === 0;

  const safeTargetDate = canAdvance
    ? targetDate
    : earliestDeadline! < universe.currentDate
      ? universe.currentDate
      : earliestDeadline!;

  return {
    teamId: humanTeamId,
    currentDate: universe.currentDate,
    requestedDate: targetDate,
    safeTargetDate,
    canAdvance,
    blockingDecisions,
    blockingDecisionCount: blockingDecisions.length,
    earliestDeadline,
    reason: canAdvance
      ? null
      : "Unresolved human GM DFA decisions require attention.",
  };
}
