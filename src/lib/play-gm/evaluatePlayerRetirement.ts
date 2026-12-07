import type {
  GMUniverse,
} from "./universeTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

type Player = GMUniverse["players"][number];

export type GMRetirementEvaluation = {
  playerId: number;
  season: number;
  eligible: boolean;
  probability: number;
  randomDraw: number | null;
  decision: "retire" | "continue" | "protected" | "review";
  reason: string;
};

export function evaluatePlayerRetirement(
  player: Player,
  season: number,
  franchiseSeed: string
): GMRetirementEvaluation {
  if (
    !Number.isSafeInteger(season) ||
    season < 1876 ||
    season > 9999 ||
    !franchiseSeed.trim()
  ) {
    throw new Error("Invalid retirement evaluation inputs.");
  }

  const base = {
    playerId: player.id,
    season,
    eligible: false,
    probability: 0,
    randomDraw: null,
  };

  if (
    player.age === null ||
    !Number.isSafeInteger(player.age) ||
    player.age < 0
  ) {
    return {
      ...base,
      decision: "review",
      reason: "Reliable player age unavailable.",
    };
  }

  if (player.age < 30) {
    return {
      ...base,
      decision: "continue",
      reason: "Player below modeled retirement age.",
    };
  }

  if (
    player.rosterStatus === "designated-for-assignment"
  ) {
    return {
      ...base,
      decision: "protected",
      reason: "Unresolved roster designation.",
    };
  }

  if (
    player.contractTerms &&
    player.contractTerms.endSeason >= season
  ) {
    return {
      ...base,
      decision: "protected",
      reason: "Active guaranteed contract.",
    };
  }

  const option = player.contractOption;

  if (
    option &&
    option.optionYear >= season &&
    (
      option.status === "pending" ||
      option.status === "exercised"
    )
  ) {
    return {
      ...base,
      decision: "protected",
      reason: "Active or unresolved contract option.",
    };
  }

  if (
    player.organizationId !== null &&
    !player.contractTerms
  ) {
    return {
      ...base,
      decision: "review",
      reason: "Organization contract commitments unavailable.",
    };
  }

  let probability =
    player.age >= 45 ? 0.95 :
    player.age >= 42 ? 0.75 :
    player.age >= 40 ? 0.50 :
    player.age >= 38 ? 0.30 :
    player.age >= 36 ? 0.15 :
    player.age >= 34 ? 0.06 :
    0.015;

  if (
    player.organizationId === null &&
    player.rosterStatus === "free-agent"
  ) {
    probability *= 1.5;
  } else if (
    player.rosterStatus === "minor-league"
  ) {
    probability *= 1.25;
  } else if (
    player.onActiveRoster
  ) {
    probability *= 0.60;
  }

  probability = Math.min(
    0.98,
    Math.round(probability * 1000000) / 1000000
  );

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "annual-retirement",
      season,
      player.id,
    ])
  );

  const randomDraw = random();

  const retire = randomDraw < probability;

  return {
    playerId: player.id,
    season,
    eligible: true,
    probability,
    randomDraw,
    decision: retire ? "retire" : "continue",
    reason: retire
      ? "Simulated voluntary retirement."
      : "Player elects to continue career.",
  };
}
