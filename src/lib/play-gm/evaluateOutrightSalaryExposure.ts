import type { GMPlayer } from "./universeTypes";
import {
  validateOutrightPlayerDecision,
} from "./validateOutrightPlayerDecision";

export type GMOutrightContractProtection = {
  remainingGuaranteedSalaryMillions: number | null;
  guaranteedSalaryProtectedOnElectionMillions: number | null;
};

export function evaluateOutrightSalaryExposure(
  player: GMPlayer,
  protection?: GMOutrightContractProtection
) {
  const eligibility = validateOutrightPlayerDecision(
    player,
    "elect-free-agency"
  );

  const guaranteed =
    protection?.remainingGuaranteedSalaryMillions ?? null;

  const protectedSalary =
    protection?.guaranteedSalaryProtectedOnElectionMillions
      ?? null;

  for (const value of [guaranteed, protectedSalary]) {
    if (
      value !== null &&
      (!Number.isFinite(value) || value < 0)
    ) {
      throw new Error("Invalid guaranteed salary protection.");
    }
  }

  if (
    guaranteed !== null &&
    protectedSalary !== null &&
    protectedSalary > guaranteed
  ) {
    throw new Error(
      "Protected salary exceeds remaining guaranteed salary."
    );
  }

  const base = {
    playerId: player.id,
    eligible: eligibility.valid,
    remainingGuaranteedSalaryMillions: guaranteed,
    protectedSalaryMillions: protectedSalary,
  };

  if (!eligibility.valid) {
    return {
      ...base,
      guaranteedSalaryAtRiskMillions: null,
      status: eligibility.requiresReview
        ? "requires-review" as const
        : "ineligible" as const,
    };
  }

  if (guaranteed === 0) {
    return {
      ...base,
      guaranteedSalaryAtRiskMillions: 0,
      status: "no-exposure" as const,
    };
  }

  if (
    guaranteed === null ||
    protectedSalary === null
  ) {
    return {
      ...base,
      guaranteedSalaryAtRiskMillions: null,
      status: "requires-review" as const,
    };
  }

  const exposure = Number(
    (guaranteed - protectedSalary).toFixed(6)
  );

  return {
    ...base,
    guaranteedSalaryAtRiskMillions: exposure,
    status: exposure === 0
      ? "no-exposure" as const
      : "salary-at-risk" as const,
  };
}
