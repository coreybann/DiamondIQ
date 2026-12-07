import type {
  GMPlayerFatigue,
} from "./playerHealthTypes";

export type GMPositionPlayerWorkload = {
  playerId: number;
  plateAppearances: number;
  position: string;
  age: number | null;
};

export function calculatePositionPlayerFatigueIncrease(
  workload: GMPositionPlayerWorkload
): number {
  if (
    !Number.isSafeInteger(workload.plateAppearances) ||
    workload.plateAppearances < 0
  ) {
    throw new Error("Invalid batting workload.");
  }

  if (
    workload.age !== null &&
    (
      !Number.isFinite(workload.age) ||
      workload.age <= 0
    )
  ) {
    throw new Error("Invalid player age.");
  }

  if (!workload.position.trim()) {
    throw new Error("Invalid player position.");
  }

  if (workload.plateAppearances === 0) {
    return 0;
  }

  const position = workload.position.toUpperCase();

  const positionMultiplier =
    position === "C" ? 1.5 :
    position === "DH" ? 0.65 :
    1;

  const age = workload.age ?? 27;

  const ageMultiplier =
    1 + Math.max(0, age - 30) * 0.035;

  const base =
    2 + workload.plateAppearances * 1.25;

  return Math.min(
    100,
    base * positionMultiplier * ageMultiplier
  );
}

export function accumulatePositionPlayerFatigue(
  fatigue: GMPlayerFatigue,
  workload: GMPositionPlayerWorkload,
  gameDate: string
): GMPlayerFatigue {
  if (fatigue.playerId !== workload.playerId) {
    throw new Error("Batting workload player mismatch.");
  }

  if (
    !Number.isFinite(fatigue.fatigue) ||
    fatigue.fatigue < 0 ||
    fatigue.fatigue > 100
  ) {
    throw new Error("Invalid existing fatigue.");
  }

  const date = new Date(gameDate + "T00:00:00Z");

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== gameDate
  ) {
    throw new Error("Invalid batting appearance date.");
  }

  if (
    fatigue.lastGameDate &&
    gameDate < fatigue.lastGameDate
  ) {
    throw new Error("Batting appearance is out of order.");
  }

  if (
    fatigue.lastRecoveryDate &&
    gameDate < fatigue.lastRecoveryDate
  ) {
    throw new Error("Appearance precedes recovery processing.");
  }

  const increase =
    calculatePositionPlayerFatigueIncrease(workload);

  if (workload.plateAppearances === 0) {
    return fatigue;
  }

  const previousDay = new Date(date);

  previousDay.setUTCDate(
    previousDay.getUTCDate() - 1
  );

  const previousDate =
    previousDay.toISOString().slice(0, 10);

  const consecutive =
    fatigue.lastGameDate === gameDate ||
    fatigue.lastGameDate === previousDate;

  const consecutiveGamesPlayed = consecutive
    ? fatigue.consecutiveGamesPlayed + 1
    : 1;

  const consecutivePenalty = Math.min(
    8,
    Math.max(0, consecutiveGamesPlayed - 3) * 0.75
  );

  return {
    ...fatigue,
    fatigue: Math.min(
      100,
      fatigue.fatigue +
      increase +
      consecutivePenalty
    ),
    consecutiveGamesPlayed,
    consecutiveDaysRested: 0,
    lastGameDate: gameDate,
    recentPlateAppearances:
      fatigue.recentPlateAppearances +
      workload.plateAppearances,
  };
}
