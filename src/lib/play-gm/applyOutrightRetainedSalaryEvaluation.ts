import type { GMRetainedSalaryObligation } from "./retainedSalaryTypes";
import type {
  evaluateOutrightRetainedSalary,
} from "./evaluateOutrightRetainedSalary";

export function applyOutrightRetainedSalaryEvaluation(
  obligation: GMRetainedSalaryObligation,
  evaluation: ReturnType<typeof evaluateOutrightRetainedSalary>
): GMRetainedSalaryObligation {
  if (obligation.source !== "outright-election") {
    throw new Error("Invalid outright salary obligation source.");
  }

  if (obligation.playerId !== evaluation.playerId) {
    throw new Error("Outright salary obligation player mismatch.");
  }

  if (!evaluation.eligible) {
    throw new Error("Ineligible outright salary evaluation.");
  }

  if (
    obligation.status !== "requires-review" ||
    obligation.retainedSalaryMillions !== null ||
    obligation.totalRetainedSalaryMillions != null
  ) {
    throw new Error("Outright salary obligation already evaluated.");
  }

  const guaranteed =
    evaluation.remainingGuaranteedSalaryMillions;

  const retained =
    evaluation.retainedSalaryMillions;

  const forfeited =
    evaluation.forfeitedSalaryMillions;

  for (const value of [guaranteed, retained, forfeited]) {
    if (
      value !== null &&
      (!Number.isFinite(value) || value < 0)
    ) {
      throw new Error("Invalid retained salary evaluation.");
    }
  }

  if (
    guaranteed !== null &&
    retained !== null &&
    forfeited !== null &&
    Math.abs(guaranteed - retained - forfeited) > 0.000001
  ) {
    throw new Error("Guaranteed salary does not reconcile.");
  }

  const complete =
    guaranteed !== null &&
    retained !== null &&
    forfeited !== null;

  return {
    ...obligation,
    remainingGuaranteedSalaryMillions: guaranteed,
    totalRetainedSalaryMillions:
      complete ? retained : null,
    totalForfeitedSalaryMillions:
      complete ? forfeited : null,
    retainedSalaryMillions:
      complete && retained === 0 ? 0 : null,
    status:
      complete && retained === 0
        ? "resolved"
        : "requires-review",
  };
}
