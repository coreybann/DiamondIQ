import type { GMUniverse } from "./universeTypes";

import {
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "./validateContractExtensionOffer";

import {
  evaluateContractExtensionValue,
} from "./evaluateContractExtensionValue";

export type GMContractExtensionDecision = {
  decision: "accept" | "reject" | "counter";
  score: number;
  reason: string;
  counteroffer?: {
    years: number;
    annualSalaryMillions: number;
  };
};

export function evaluateContractExtensionDecision(
  universe: GMUniverse,
  proposal: GMContractExtensionProposal,
  projectedWar: number | null,
  minimumSalaryMillions: number = 0.8
): GMContractExtensionDecision {
  validateContractExtensionOffer(
    universe,
    proposal,
    minimumSalaryMillions
  );

  const valuation = evaluateContractExtensionValue(
    universe,
    proposal.playerId,
    projectedWar,
    minimumSalaryMillions
  );

  const salaryRatio =
    proposal.annualSalaryMillions /
    valuation.recommendedAnnualSalaryMillions;

  const totalRatio =
    (proposal.annualSalaryMillions * proposal.years) /
    valuation.recommendedTotalMillions;

  const durationFit = Math.max(
    0,
    1 -
      Math.abs(
        proposal.years - valuation.recommendedYears
      ) / valuation.recommendedYears
  );

  const rawScore =
    Math.min(1.2, salaryRatio) * 55 +
    Math.min(1.2, totalRatio) * 30 +
    durationFit * 15;

  const score = Number(
    Math.min(100, Math.max(0, rawScore)).toFixed(2)
  );

  if (
    score >= 85 &&
    proposal.annualSalaryMillions >=
      valuation.minimumAnnualSalaryMillions
  ) {
    return {
      decision: "accept",
      score,
      reason:
        "The offer provides acceptable annual salary and guaranteed value.",
    };
  }

  if (score < 45 || salaryRatio < 0.5) {
    return {
      decision: "reject",
      score,
      reason:
        "The offer falls substantially below the player's expectations.",
    };
  }

  const counterYears = valuation.recommendedYears;

  const counterSalary = Math.ceil(
    Math.max(
      minimumSalaryMillions,
      proposal.annualSalaryMillions,
      valuation.recommendedAnnualSalaryMillions
    ) * 1000
  ) / 1000;

  return {
    decision: "counter",
    score,
    reason:
      "The player is interested but seeks improved contract terms.",
    counteroffer: {
      years: counterYears,
      annualSalaryMillions: counterSalary,
    },
  };
}
