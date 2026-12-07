import type {
  GMPlayerFatigue,
} from "./playerHealthTypes";

export type GMFatigueRecoveryContext = {
  position: string;
  age: number | null;
};

function parseDate(value: string): Date {
  const date = new Date(value + "T00:00:00Z");

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid fatigue recovery date.");
  }

  return date;
}

export function recoverPlayerFatigue(
  fatigue: GMPlayerFatigue,
  context: GMFatigueRecoveryContext,
  recoveryDate: string
): GMPlayerFatigue {
  const target = parseDate(recoveryDate);

  if (
    !Number.isFinite(fatigue.fatigue) ||
    fatigue.fatigue < 0 ||
    fatigue.fatigue > 100
  ) {
    throw new Error("Invalid fatigue level.");
  }

  for (const value of [
    fatigue.consecutiveGamesPlayed,
    fatigue.consecutiveDaysRested,
    fatigue.recentPlateAppearances,
    fatigue.recentPitchingOuts,
    fatigue.recentBattersFaced,
  ]) {
    if (
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      throw new Error("Invalid fatigue workload counter.");
    }
  }

  if (
    context.age !== null &&
    (
      !Number.isFinite(context.age) ||
      context.age <= 0
    )
  ) {
    throw new Error("Invalid player age.");
  }

  if (!context.position.trim()) {
    throw new Error("Invalid player position.");
  }

  if (fatigue.lastGameDate) {
    parseDate(fatigue.lastGameDate);
  }

  if (fatigue.lastRecoveryDate) {
    parseDate(fatigue.lastRecoveryDate);
  }

  if (
    fatigue.lastGameDate &&
    recoveryDate < fatigue.lastGameDate
  ) {
    throw new Error("Recovery precedes latest appearance.");
  }

  if (
    fatigue.lastRecoveryDate &&
    recoveryDate < fatigue.lastRecoveryDate
  ) {
    throw new Error("Recovery date is out of order.");
  }

  if (fatigue.lastRecoveryDate === recoveryDate) {
    return fatigue;
  }

  const position = context.position.toUpperCase();

  const pitcher = ["P", "SP", "RP", "CP"]
    .includes(position);

  const age = context.age ?? 27;

  const ageMultiplier = Math.max(
    0.65,
    1 - Math.max(0, age - 30) * 0.025
  );

  const overnightRecovery = pitcher
    ? 14
    : position === "C" ? 5 : 7;

  const restDayRecovery = pitcher
    ? 24
    : position === "C" ? 20 : 24;

  const previousDate =
    fatigue.lastRecoveryDate ??
    fatigue.lastGameDate;

  const elapsedDays = previousDate
    ? Math.round(
        (
          target.getTime() -
          parseDate(previousDate).getTime()
        ) / 86400000
      )
    : 1;

  let current = { ...fatigue };

  const cursor = new Date(target);

  cursor.setUTCDate(
    cursor.getUTCDate() - elapsedDays
  );

  for (let day = 0; day < elapsedDays; day++) {
    const previousDay =
      cursor.toISOString().slice(0, 10);

    const played =
      current.lastGameDate === previousDay;

    const recovery = (
      played
        ? overnightRecovery
        : restDayRecovery
    ) * ageMultiplier;

    current = {
      ...current,
      fatigue: Math.max(
        0,
        current.fatigue - recovery
      ),
      consecutiveGamesPlayed: played
        ? current.consecutiveGamesPlayed
        : 0,
      consecutiveDaysRested: played
        ? 0
        : current.consecutiveDaysRested + 1,
      recentPlateAppearances: Math.floor(
        current.recentPlateAppearances * 0.85
      ),
      recentPitchingOuts: Math.floor(
        current.recentPitchingOuts * 0.85
      ),
      recentBattersFaced: Math.floor(
        current.recentBattersFaced * 0.85
      ),
    };

    cursor.setUTCDate(
      cursor.getUTCDate() + 1
    );
  }

  return {
    ...current,
    lastRecoveryDate: recoveryDate,
  };
}
