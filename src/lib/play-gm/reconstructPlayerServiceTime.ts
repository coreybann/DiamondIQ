import {
  classifyServiceTimeTransaction,
  type GMServiceTimeTransaction,
} from "./classifyServiceTimeTransaction";

export type GMServiceSeasonCalendar = {
  season: number;
  firstDate: string;
  lastDate: string;
  openingRosterEligible?: boolean;
};

const DAY_MS = 86400000;
const ANNUAL_SERVICE_CAP = 172;

function parseDate(date: string): number {
  const value = Date.parse(date);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(value) ||
    new Date(value).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid service-time date.");
  }

  return value;
}

export function reconstructPlayerServiceTime(
  transactions: readonly GMServiceTimeTransaction[],
  calendars: readonly GMServiceSeasonCalendar[],
  referenceDate: string
) {
  const reference = parseDate(referenceDate);
  const reviewReasons = new Set<string>();

  const unique = new Map<number, GMServiceTimeTransaction>();

  for (const transaction of transactions) {
    parseDate(transaction.date);

    if (transaction.effectiveDate !== undefined) {
      parseDate(transaction.effectiveDate);
    }

    if (transaction.date > referenceDate) continue;

    const existing = unique.get(transaction.id);

    if (
      existing &&
      JSON.stringify(existing) !== JSON.stringify(transaction)
    ) {
      throw new Error("Conflicting service-time transactions.");
    }

    unique.set(transaction.id, transaction);
  }

  const events = [...unique.values()]
    .map(classifyServiceTimeTransaction)
    .sort(
      (a, b) =>
        a.transactionDate.localeCompare(b.transactionDate) ||
        a.transactionId - b.transactionId
    );

  const seasons = [...calendars].sort(
    (a, b) => a.season - b.season
  );

  const seenSeasons = new Set<number>();

  for (const calendar of seasons) {
    const first = parseDate(calendar.firstDate);
    const last = parseDate(calendar.lastDate);

    if (
      !Number.isSafeInteger(calendar.season) ||
      seenSeasons.has(calendar.season) ||
      first > last ||
      Number(calendar.firstDate.slice(0, 4)) !== calendar.season ||
      Number(calendar.lastDate.slice(0, 4)) !== calendar.season
    ) {
      throw new Error("Invalid service-time season calendar.");
    }

    seenSeasons.add(calendar.season);
  }

  for (const event of events) {
    if (event.requiresReview) {
      reviewReasons.add(
        `Transaction ${event.transactionId} requires review.`
      );
    }
  }

  const firstEntry = events.find(
    event => event.event === "enter-mlb"
  );

  if (!firstEntry) {
    reviewReasons.add("Initial MLB roster entry is unconfirmed.");
  } else {
    const firstYear = Number(
      firstEntry.transactionDate.slice(0, 4)
    );

    const lastYear = Number(referenceDate.slice(0, 4));

    for (let year = firstYear; year <= lastYear; year++) {
      if (!seenSeasons.has(year)) {
        reviewReasons.add(`Missing season calendar: ${year}.`);
      }
    }
  }

  const annualService: {
    season: number;
    rosterDays: number;
    estimatedServiceDays: number | null;
  }[] = [];

  for (const calendar of seasons) {
    const first = parseDate(calendar.firstDate);
    const last = Math.min(
      parseDate(calendar.lastDate),
      reference
    );

    if (first > last) continue;

    let inMLB = false;
    let eventIndex = 0;
    let rosterDays = 0;
    let openingSnapshotApplied = false;

    for (let day = first; day <= last; day += DAY_MS) {
      while (
        eventIndex < events.length &&
        parseDate(
          events[eventIndex].transactionDate
        ) <= day
      ) {
        const event = events[eventIndex++];

        if (event.event === "enter-mlb") {
          inMLB = true;
        } else if (event.event === "leave-mlb") {
          inMLB = false;
        }
      }

      if (!openingSnapshotApplied) {
        openingSnapshotApplied = true;

        if (calendar.openingRosterEligible !== undefined) {
          inMLB = calendar.openingRosterEligible;
        }
      }

      if (inMLB) rosterDays++;
    }

    const fullSeasonDays =
      (parseDate(calendar.lastDate) - first) / DAY_MS + 1;

    const full2020Season =
      calendar.season === 2020 &&
      rosterDays === fullSeasonDays;

    const specialSeason =
      calendar.season === 2020 &&
      rosterDays > 0 &&
      !full2020Season;

    if (specialSeason) {
      reviewReasons.add(
        "2020 requires special service-time conversion."
      );
    }

    annualService.push({
      season: calendar.season,
      rosterDays,
      estimatedServiceDays: specialSeason
        ? null
        : full2020Season
          ? ANNUAL_SERVICE_CAP
          : Math.min(rosterDays, ANNUAL_SERVICE_CAP),
    });
  }

  const estimatedServiceDays = annualService.reduce(
    (total, season) =>
      total + (season.estimatedServiceDays ?? 0),
    0
  );

  return {
    referenceDate,
    annualService,
    estimatedServiceDays,
    estimateComplete: reviewReasons.size === 0,
    requiresReview: reviewReasons.size > 0,
    reviewReasons: [...reviewReasons],
    officialServiceTime: false as const,
  };
}
