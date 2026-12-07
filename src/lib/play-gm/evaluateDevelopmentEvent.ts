import type {
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerDevelopmentRecord,
} from "./playerDevelopmentTypes";

import type {
  GMSimulationRandom,
} from "./simulationRandom";

export type GMDevelopmentEventProbabilities = {
  breakout: number;
  regression: number;
};

export type GMDevelopmentEventOutcome = {
  playerId: number;
  type: "breakout" | "regression";
  previousTalent: number;
  updatedTalent: number;
  previousPotential: number;
  updatedPotential: number;
  description: string;
};

function validateInputs(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  elapsedDays: number
) {
  if (player.id !== record.playerId) {
    throw new Error("Development event player mismatch.");
  }

  if (
    !Number.isSafeInteger(elapsedDays) ||
    elapsedDays < 0
  ) {
    throw new Error("Invalid development event duration.");
  }

  if (
    player.age !== null &&
    (!Number.isFinite(player.age) || player.age <= 0)
  ) {
    throw new Error("Invalid development event age.");
  }

  const current = record.currentTalent;
  const potential = record.potentialTalent;

  for (const value of [current, potential]) {
    if (
      value !== null &&
      (
        !Number.isFinite(value) ||
        value < 20 ||
        value > 80
      )
    ) {
      throw new Error("Invalid development event rating.");
    }
  }

  if (
    current !== null &&
    potential !== null &&
    potential < current
  ) {
    throw new Error("Potential below current talent.");
  }
}

export function calculateDevelopmentEventProbabilities(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  elapsedDays: number
): GMDevelopmentEventProbabilities {
  validateInputs(player, record, elapsedDays);

  const age = player.age;

  if (
    age === null ||
    record.currentTalent === null ||
    record.potentialTalent === null ||
    elapsedDays === 0
  ) {
    return { breakout: 0, regression: 0 };
  }

  let breakout =
    age <= 23 ? 0.12 :
    age <= 27 ? 0.09 :
    age <= 31 ? 0.045 :
    0.015;

  let regression =
    age <= 23 ? 0.055 :
    age <= 27 ? 0.045 :
    age <= 31 ? 0.065 :
    age <= 35 ? 0.12 :
    0.20;

  if (record.role === "pitcher") {
    breakout *= 1.15;
    regression *= 1.25;
  }

  if (
    player.rosterStatus === "minor-league" &&
    age <= 26
  ) {
    breakout *= 1.15;
  }

  const years = elapsedDays / 365.25;

  const total = breakout + regression;

  const eventProbability =
    1 - Math.pow(1 - total, years);

  return {
    breakout:
      eventProbability * breakout / total,
    regression:
      eventProbability * regression / total,
  };
}

function drawRandom(
  random: GMSimulationRandom
): number {
  const value = random();

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 1
  ) {
    throw new Error("Invalid development event random draw.");
  }

  return value;
}

export function evaluateDevelopmentEvent(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  elapsedDays: number,
  random: GMSimulationRandom
): GMDevelopmentEventOutcome | null {
  const probabilities =
    calculateDevelopmentEventProbabilities(
      player,
      record,
      elapsedDays
    );

  if (
    probabilities.breakout +
    probabilities.regression === 0
  ) {
    return null;
  }

  const current = record.currentTalent!;
  const potential = record.potentialTalent!;

  const draw = drawRandom(random);

  if (
    draw >=
    probabilities.breakout +
    probabilities.regression
  ) {
    return null;
  }

  const breakout =
    draw < probabilities.breakout;

  const magnitude = drawRandom(random);

  let updatedTalent: number;
  let updatedPotential: number;

  if (breakout) {
    const improvement = 2 + magnitude * 5;

    updatedTalent = Math.min(
      80,
      current + improvement
    );

    updatedPotential = Math.min(
      80,
      Math.max(
        updatedTalent,
        potential + 1 + magnitude * 4
      )
    );
  } else {
    const decline = 2 + magnitude * 5;

    updatedTalent = Math.max(
      20,
      current - decline
    );

    updatedPotential = Math.max(
      updatedTalent,
      potential - 1 - magnitude * 4
    );
  }

  if (
    updatedTalent === current &&
    updatedPotential === potential
  ) {
    return null;
  }

  return {
    playerId: player.id,
    type: breakout ? "breakout" : "regression",
    previousTalent: current,
    updatedTalent,
    previousPotential: potential,
    updatedPotential,
    description: breakout
      ? `${player.name} experienced a development breakout.`
      : `${player.name} experienced unexpected development regression.`,
  };
}
