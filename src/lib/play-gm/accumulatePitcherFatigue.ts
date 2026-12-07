import type {
  GMPlayerFatigue,
} from "./playerHealthTypes";

export type GMPitchingWorkload = {
  playerId: number;
  battersFaced: number;
  outsRecorded: number;
};

export function calculatePitchingFatigueIncrease(
  workload: GMPitchingWorkload
): number {
  for (const value of [
    workload.battersFaced,
    workload.outsRecorded,
  ]) {
    if (
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      throw new Error("Invalid pitching workload.");
    }
  }

  if (
    workload.outsRecorded >
    workload.battersFaced
  ) {
    throw new Error("Pitching outs exceed batters faced.");
  }

  if (workload.battersFaced === 0) {
    return 0;
  }

  const base =
    workload.battersFaced * 1.6 +
    workload.outsRecorded * 0.35;

  const extendedAppearance =
    Math.max(0, workload.battersFaced - 20) * 0.8;

  return Math.min(
    100,
    base + extendedAppearance
  );
}

export function accumulatePitcherFatigue(
  fatigue: GMPlayerFatigue,
  workload: GMPitchingWorkload,
  gameDate: string
): GMPlayerFatigue {
  if (fatigue.playerId !== workload.playerId) {
    throw new Error("Pitching workload player mismatch.");
  }

  if (
    !Number.isFinite(fatigue.fatigue) ||
    fatigue.fatigue < 0 ||
    fatigue.fatigue > 100
  ) {
    throw new Error("Invalid existing fatigue.");
  }

  const date = new Date(
    gameDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== gameDate
  ) {
    throw new Error("Invalid pitching appearance date.");
  }

  if (
    fatigue.lastGameDate &&
    gameDate < fatigue.lastGameDate
  ) {
    throw new Error("Pitching appearance is out of order.");
  }

  if (
    fatigue.lastRecoveryDate &&
    gameDate < fatigue.lastRecoveryDate
  ) {
    throw new Error("Appearance precedes recovery processing.");
  }

  const increase =
    calculatePitchingFatigueIncrease(workload);

  if (workload.battersFaced === 0) {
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

  const repeatedAppearancePenalty =
    Math.min(
      12,
      Math.max(0, consecutiveGamesPlayed - 1) * 3
    );

  return {
    ...fatigue,
    fatigue: Math.min(
      100,
      fatigue.fatigue +
      increase +
      repeatedAppearancePenalty
    ),
    consecutiveGamesPlayed,
    consecutiveDaysRested: 0,
    lastGameDate: gameDate,
    recentPitchingOuts:
      fatigue.recentPitchingOuts +
      workload.outsRecorded,
    recentBattersFaced:
      fatigue.recentBattersFaced +
      workload.battersFaced,
  };
}
