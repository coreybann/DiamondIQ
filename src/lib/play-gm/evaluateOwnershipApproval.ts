import { evaluateOwnershipSpending } from "./evaluateOwnershipSpending";
import type { GMTeam } from "./universeTypes";

export type OwnershipApprovalInput = {
  annualSalaryMillions: number;
  years: number;
  projectedWar: number;
  needScore: number;
  annualSurplusMillions: number;
};

export type OwnershipApprovalDecision =
  | "approved"
  | "denied"
  | "pending-financial-review";

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function evaluateOwnershipApproval(
  team: GMTeam,
  input: OwnershipApprovalInput
) {
  const {
    annualSalaryMillions,
    years,
    projectedWar,
    needScore,
    annualSurplusMillions,
  } = input;

  if (
    !Object.values(input).every(Number.isFinite) ||
    annualSalaryMillions <= 0 ||
    !Number.isInteger(years) ||
    years < 1 ||
    needScore < 0 ||
    needScore > 100
  ) {
    throw new Error("Invalid ownership approval input.");
  }

  const spending = evaluateOwnershipSpending(
    team,
    annualSalaryMillions
  );

  const totalCommitmentMillions =
    annualSalaryMillions * years;

  const performanceScore = clamp(projectedWar * 20);
  const valueScore = clamp(50 + annualSurplusMillions * 3);

  const commitmentPenalty = Math.min(
    25,
    Math.max(0, years - 3) * 4 +
    Math.max(0, totalCommitmentMillions - 100) * 0.05
  );

  const justificationScore = Number(
    clamp(
      performanceScore * 0.40 +
      needScore * 0.35 +
      valueScore * 0.25 -
      commitmentPenalty
    ).toFixed(2)
  );

  const thresholds = {
    "within-target": 0,
    flexible: 50,
    exceptional: 70,
    "special-approval": 85,
    unknown: null,
  };

  const requiredScore = thresholds[spending.tier];

  let decision: OwnershipApprovalDecision;
  let reason: string;

  if (requiredScore === null) {
    decision = "pending-financial-review";
    reason = "Incomplete payroll or ownership budget information.";
  } else if (justificationScore >= requiredScore) {
    decision = "approved";
    reason = "Contract satisfies ownership spending requirements.";
  } else {
    decision = "denied";
    reason = "Player value does not justify the additional spending.";
  }

  return {
    ...spending,
    decision,
    reason,
    justificationScore,
    requiredScore,
    totalCommitmentMillions,
    performanceScore,
    valueScore,
    commitmentPenalty,
  };
}
