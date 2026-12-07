import type { GMUniverse } from "./universeTypes";

import type {
  GMMinorLeagueContractOffer,
} from "./minorLeagueContractTypes";

import {
  validateMinorLeagueContractOffer,
} from "./validateMinorLeagueContractOffer";

export type GMMinorLeagueDecisionContext = {
  minimumMajorLeagueSalaryMillions: number;
  expectedMajorLeagueSalaryMillions: number | null;
  competingMajorLeagueOffer: boolean;
};

export type GMMinorLeagueContractDecision = {
  decision: "accept" | "reject" | "negotiate";
  score: number;
  reason: string;
};

export function evaluateMinorLeagueContractDecision(
  universe: GMUniverse,
  offer: GMMinorLeagueContractOffer,
  context: GMMinorLeagueDecisionContext
): GMMinorLeagueContractDecision {
  validateMinorLeagueContractOffer(
    universe,
    offer,
    context.minimumMajorLeagueSalaryMillions
  );

  const expected =
    context.expectedMajorLeagueSalaryMillions;

  if (
    expected !== null &&
    (!Number.isFinite(expected) || expected < 0)
  ) {
    throw new Error("Invalid expected market salary.");
  }

  if (
    typeof context.competingMajorLeagueOffer !== "boolean"
  ) {
    throw new Error("Invalid competing offer setting.");
  }

  const player = universe.players.find(
    entry => entry.id === offer.playerId
  )!;

  if (context.competingMajorLeagueOffer) {
    return {
      decision: "reject",
      score: 0,
      reason: "Player prefers an available major league contract.",
    };
  }

  let score = 40;

  score += Math.min(
    25,
    offer.minorLeagueSalaryMillions / 0.1 * 25
  );

  score += Math.min(
    10,
    Math.max(
      0,
      offer.majorLeagueSalaryMillions /
        context.minimumMajorLeagueSalaryMillions - 1
    ) * 10
  );

  if (offer.nonRosterInvitation) {
    score += 15;
  }

  if (player.age !== null) {
    if (player.age >= 34) {
      score += 10;
    } else if (player.age >= 30) {
      score += 5;
    }
  }

  if (expected !== null) {
    const marketRatio =
      expected / context.minimumMajorLeagueSalaryMillions;

    score -= Math.min(
      45,
      Math.max(0, marketRatio - 1) * 15
    );
  } else {
    score -= 5;
  }

  score = Math.round(
    Math.max(0, Math.min(100, score)) * 100
  ) / 100;

  if (score >= 65) {
    return {
      decision: "accept",
      score,
      reason: "Offer provides an acceptable organizational opportunity.",
    };
  }

  if (score >= 45) {
    return {
      decision: "negotiate",
      score,
      reason: "Player seeks improved contract terms or opportunities.",
    };
  }

  return {
    decision: "reject",
    score,
    reason: "Offer does not meet the player's market expectations.",
  };
}
