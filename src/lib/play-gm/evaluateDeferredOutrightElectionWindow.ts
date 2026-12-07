import type { GMUniverse } from "./universeTypes";
import {
  evaluateDeferredOutrightElectionRecord,
} from "./evaluateDeferredOutrightElectionRecord";

export type GMDeferredElectionCalendar = {
  season: number;
  seasonEndDate: string;
  finalPostseasonGameDate?: string | null;
};

function validateDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Invalid deferred election date.");
  }

  const parsed = new Date(`${date}T00:00:00Z`);

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid deferred election date.");
  }

  return parsed;
}

export function evaluateDeferredOutrightElectionWindow(
  universe: GMUniverse,
  playerId: number,
  calendar: GMDeferredElectionCalendar
) {
  validateDate(universe.currentDate);

  if (
    !Number.isSafeInteger(calendar.season) ||
    calendar.season < 1900 ||
    calendar.season > 2100
  ) {
    throw new Error("Invalid deferred election season.");
  }

  const end = validateDate(calendar.seasonEndDate);

  if (
    end.getUTCFullYear() !== calendar.season
  ) {
    throw new Error("Deferred election calendar mismatch.");
  }

  const postseasonDate =
    calendar.finalPostseasonGameDate ?? null;

  if (postseasonDate !== null) {
    const postseasonEnd = validateDate(postseasonDate);

    if (
      postseasonEnd.getUTCFullYear() !== calendar.season ||
      postseasonDate <= calendar.seasonEndDate
    ) {
      throw new Error(
        "Invalid deferred election postseason calendar."
      );
    }
  }

  const record =
    evaluateDeferredOutrightElectionRecord(
      universe,
      playerId
    );

  const base = {
    ...record,
    electionSeason: calendar.season,
    deadlineEasternTime: null as string | null,
    windowStartDate: null as string | null,
    windowEndDate: null as string | null,
    canElect: false,
  };

  if (!record.validPendingElection) {
    return {
      ...base,
      windowStatus: "unavailable" as const,
    };
  }

  const assignmentDate = validateDate(
    record.assignmentDate!
  );

  if (
    assignmentDate.getUTCFullYear() > calendar.season ||
    record.assignmentDate! > calendar.seasonEndDate
  ) {
    throw new Error(
      "Assignment occurs after applicable season end."
    );
  }

  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() + 1);

  const windowStartDate =
    start.toISOString().slice(0, 10);

  let windowEndDate =
    `${calendar.season}-10-15`;

  let deadlineEasternTime: string | null = null;

  if (postseasonDate !== null) {
    const extendedDeadline = validateDate(postseasonDate);

    extendedDeadline.setUTCDate(
      extendedDeadline.getUTCDate() + 2
    );

    const postseasonDeadline =
      extendedDeadline.toISOString().slice(0, 10);

    if (postseasonDeadline > windowEndDate) {
      windowEndDate = postseasonDeadline;
      deadlineEasternTime = "20:00";
    }
  }

  if (windowEndDate < windowStartDate) {
    throw new Error(
      "Deferred election calendar requires review."
    );
  }

  const windowStatus =
    universe.currentDate < windowStartDate
      ? "not-open" as const
      : universe.currentDate > windowEndDate
        ? "expired" as const
        : "open" as const;

  return {
    ...base,
    windowStartDate,
    windowEndDate,
    deadlineEasternTime,
    windowStatus,
    canElect: windowStatus === "open",
  };
}
