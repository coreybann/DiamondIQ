import type {
  GMPlayer,
} from "./universeTypes";

import type {
  GMPlayerInjury,
} from "./playerHealthTypes";

import type {
  GMPlayerDevelopmentRecord,
} from "./playerDevelopmentTypes";

import type {
  GMSimulationRandom,
} from "./simulationRandom";

export type GMInjuryDevelopmentImpact = {
  playerId: number;
  injuryId: string;
  previousTalent: number;
  updatedTalent: number;
  previousPotential: number;
  updatedPotential: number;
  talentLoss: number;
  potentialLoss: number;
};

export function evaluateInjuryDevelopmentImpact(
  player: GMPlayer,
  record: GMPlayerDevelopmentRecord,
  injury: GMPlayerInjury,
  random: GMSimulationRandom
): GMInjuryDevelopmentImpact | null {
  if (
    player.id !== record.playerId ||
    player.id !== injury.playerId
  ) {
    throw new Error("Injury development player mismatch.");
  }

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
    throw new Error("Invalid injury development ratings.");
  }

  if (
    player.age !== null &&
    (
      !Number.isFinite(player.age) ||
      player.age <= 0
    )
  ) {
    throw new Error("Invalid injury development age.");
  }

  if (
    injury.status !== "recovered" ||
    injury.actualRecoveryDate === null
  ) {
    return null;
  }

  const start = Date.parse(
    injury.injuryDate + "T00:00:00Z"
  );

  const end = Date.parse(
    injury.actualRecoveryDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start
  ) {
    throw new Error("Invalid injury recovery dates.");
  }

  const recoveryDays =
    (end - start) / 86400000;

  if (injury.severity === "minor") {
    return null;
  }

  let probability: number;
  let maximumLoss: number;

  switch (injury.severity) {
    case "moderate":
      probability = 0.08;
      maximumLoss = 1.5;
      break;

    case "severe":
      probability = 0.30;
      maximumLoss = 4;
      break;

    case "season-ending":
      probability = 0.60;
      maximumLoss = 7;
      break;

    default:
      throw new Error("Invalid injury severity.");
  }

  const ageMultiplier =
    1 + Math.max(
      0,
      (player.age ?? 27) - 29
    ) * 0.035;

  const durationMultiplier =
    1 + Math.min(
      0.5,
      recoveryDays / 730
    );

  const pitchingRisk =
    record.role === "pitcher" &&
    ["ligament", "tendon", "joint"]
      .includes(injury.category)
      ? 1.25
      : 1;

  probability = Math.min(
    0.95,
    probability *
    ageMultiplier *
    durationMultiplier *
    pitchingRisk
  );

  function draw(): number {
    const value = random();

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value >= 1
    ) {
      throw new Error("Invalid injury development random draw.");
    }

    return value;
  }

  if (draw() >= probability) {
    return null;
  }

  const magnitude = draw();

  const estimatedLoss =
    maximumLoss *
    (0.25 + magnitude * 0.75) *
    ageMultiplier *
    pitchingRisk;

  const updatedTalent = Math.max(
    20,
    current - estimatedLoss
  );

  const updatedPotential = Math.max(
    updatedTalent,
    potential - estimatedLoss * 0.6
  );

  if (
    updatedTalent === current &&
    updatedPotential === potential
  ) {
    return null;
  }

  return {
    playerId: player.id,
    injuryId: injury.id,
    previousTalent: current,
    updatedTalent,
    previousPotential: potential,
    updatedPotential,
    talentLoss: current - updatedTalent,
    potentialLoss: potential - updatedPotential,
  };
}
