import type {
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerDevelopmentRecord,
} from "./playerDevelopmentTypes";

import type {
  GMSimulationRandom,
} from "./simulationRandom";

import {
  calculateExpectedAgingChange,
} from "./playerAgingCurves";

export type GMPitcherDevelopmentResult = {
  playerId: number;
  previousTalent: number;
  expectedChange: number;
  variabilityChange: number;
  updatedTalent: number;
  actualChange: number;
};

export function evaluatePitcherDevelopment(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  elapsedDays: number,
  random: GMSimulationRandom
): GMPitcherDevelopmentResult | null {
  if (player.id !== record.playerId) {
    throw new Error("Development player mismatch.");
  }

  if (
    record.role !== "pitcher" ||
    !["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  ) {
    throw new Error("Invalid pitcher development role.");
  }

  const agingChange =
    calculateExpectedAgingChange(
      player.age,
      "pitcher",
      elapsedDays
    );

  const current = record.currentTalent;
  const potential = record.potentialTalent;

  if (current === null || potential === null) {
    return null;
  }

  if (
    !Number.isFinite(current) ||
    !Number.isFinite(potential) ||
    current < 20 ||
    current > 80 ||
    potential < current ||
    potential > 80
  ) {
    throw new Error("Invalid pitcher talent ratings.");
  }

  if (elapsedDays === 0 || player.age === null) {
    return {
      playerId: player.id,
      previousTalent: current,
      expectedChange: 0,
      variabilityChange: 0,
      updatedTalent: current,
      actualChange: 0,
    };
  }

  const headroom = potential - current;

  const growthMultiplier =
    Math.min(1.5, headroom / 10);

  const expectedChange =
    agingChange > 0
      ? agingChange * growthMultiplier
      : agingChange;

  const draw = random();

  if (
    !Number.isFinite(draw) ||
    draw < 0 ||
    draw >= 1
  ) {
    throw new Error("Invalid development random draw.");
  }

  const age = player.age;

  const volatility =
    age <= 23 ? 3.75 :
    age <= 27 ? 3.25 :
    age <= 32 ? 2.5 :
    3.0;

  const variabilityChange =
    (draw * 2 - 1) *
    volatility *
    Math.sqrt(elapsedDays / 365.25);

  const updatedTalent = Math.max(
    20,
    Math.min(
      potential,
      current + expectedChange + variabilityChange
    )
  );

  return {
    playerId: player.id,
    previousTalent: current,
    expectedChange,
    variabilityChange,
    updatedTalent,
    actualChange: updatedTalent - current,
  };
}
