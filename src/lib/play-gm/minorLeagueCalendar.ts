import type {
  GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

export type GMMinorLeagueSeasonCalendar = {
  season: number;
  level: GMMinorLeagueLevel;
  openingDate: string;
  closingDate: string;
  scheduledPlayingDays: number;
  source: "simulated";
};

export type GMMinorLeagueCalendarStatus =
  | "preseason"
  | "playing-day"
  | "rest-day"
  | "offseason";

function validateDate(date: string): Date {
  const parsed = new Date(date + "T00:00:00Z");

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid minor league calendar date.");
  }

  return parsed;
}

function firstFriday(
  season: number,
  month: number
): Date {
  const date = new Date(
    Date.UTC(season, month - 1, 1)
  );

  while (date.getUTCDay() !== 5) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return date;
}

export function getMinorLeagueSeasonCalendar(
  season: number,
  level: GMMinorLeagueLevel
): GMMinorLeagueSeasonCalendar {
  if (
    !Number.isSafeInteger(season) ||
    season < 1900 ||
    season > 9998
  ) {
    throw new Error("Invalid minor league calendar season.");
  }

  const scheduledGames = {
    AAA: 150,
    AA: 138,
    "High-A": 132,
    "Single-A": 132,
  }[level];

  if (!scheduledGames) {
    throw new Error("Invalid minor league level.");
  }

  const opening = firstFriday(
    season,
    level === "AAA" ? 3 : 4
  );

  if (level === "AAA") {
    opening.setUTCDate(
      opening.getUTCDate() + 21
    );
  }

  const closing = new Date(opening);
  let playingDays = 1;

  while (playingDays < scheduledGames) {
    closing.setUTCDate(
      closing.getUTCDate() + 1
    );

    if (closing.getUTCDay() !== 1) {
      playingDays++;
    }
  }

  return {
    season,
    level,
    openingDate:
      opening.toISOString().slice(0, 10),
    closingDate:
      closing.toISOString().slice(0, 10),
    scheduledPlayingDays: scheduledGames,
    source: "simulated",
  };
}

export function getMinorLeagueCalendarStatus(
  date: string,
  season: number,
  level: GMMinorLeagueLevel
): GMMinorLeagueCalendarStatus {
  const parsed = validateDate(date);

  const calendar =
    getMinorLeagueSeasonCalendar(season, level);

  if (date < calendar.openingDate) {
    return "preseason";
  }

  if (date > calendar.closingDate) {
    return "offseason";
  }

  return parsed.getUTCDay() === 1
    ? "rest-day"
    : "playing-day";
}

export function isMinorLeaguePlayingDay(
  date: string,
  season: number,
  level: GMMinorLeagueLevel
): boolean {
  return getMinorLeagueCalendarStatus(
    date,
    season,
    level
  ) === "playing-day";
}

export function getMinorLeaguePlayingDays(
  season: number,
  level: GMMinorLeagueLevel
): string[] {
  const calendar =
    getMinorLeagueSeasonCalendar(season, level);

  const dates: string[] = [];
  const cursor = validateDate(calendar.openingDate);

  while (
    cursor.toISOString().slice(0, 10) <=
    calendar.closingDate
  ) {
    const date = cursor.toISOString().slice(0, 10);

    if (cursor.getUTCDay() !== 1) {
      dates.push(date);
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}
