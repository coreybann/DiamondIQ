import type {
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerDevelopmentRecord,
} from "./playerDevelopmentTypes";

export type GMProspectDevelopmentAdjustment = {
  playerId: number;
  eligible: boolean;
  developmentMultiplier: number;
  adjustedChange: number;
};

export function evaluateProspectDevelopment(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  baseChange: number
): GMProspectDevelopmentAdjustment {
  if (player.id !== record.playerId) {
    throw new Error("Prospect development player mismatch.");
  }

  if (!Number.isFinite(baseChange)) {
    throw new Error("Invalid prospect development change.");
  }

  const age = player.age;

  if (
    age !== null &&
    (!Number.isFinite(age) || age <= 0)
  ) {
    throw new Error("Invalid prospect age.");
  }

  const current = record.currentTalent;
  const potential = record.potentialTalent;

  if (
    current !== null &&
    (
      !Number.isFinite(current) ||
      current < 20 ||
      current > 80
    )
  ) {
    throw new Error("Invalid prospect current talent.");
  }

  if (
    potential !== null &&
    (
      !Number.isFinite(potential) ||
      potential < 20 ||
      potential > 80 ||
      (current !== null && potential < current)
    )
  ) {
    throw new Error("Invalid prospect potential.");
  }

  const eligible =
    age !== null &&
    age <= 26 &&
    player.organizationId !== null &&
    player.rosterStatus === "minor-league" &&
    !player.onActiveRoster &&
    current !== null &&
    potential !== null;

  if (!eligible) {
    return {
      playerId: player.id,
      eligible: false,
      developmentMultiplier: 1,
      adjustedChange: baseChange,
    };
  }

  const ageMultiplier =
    age <= 20 ? 1.25 :
    age <= 23 ? 1.15 :
    1.05;

  const score = player.prospectDevelopmentScore;

  const validScore =
    typeof score === "number" &&
    Number.isFinite(score) &&
    score >= 20 &&
    score <= 80;

  const developmentFactor = validScore
    ? 1 + (score - 50) / 150
    : 1;

  const headroom = potential - current;

  const opportunityFactor =
    1 + Math.min(0.15, headroom / 100);

  const multiplier = Math.max(
    0.75,
    Math.min(
      1.75,
      ageMultiplier *
      developmentFactor *
      opportunityFactor
    )
  );

  const adjustedChange = Math.max(
    20 - current,
    Math.min(
      headroom,
      baseChange > 0
        ? baseChange * multiplier
        : baseChange
    )
  );

  return {
    playerId: player.id,
    eligible: true,
    developmentMultiplier: multiplier,
    adjustedChange,
  };
}
