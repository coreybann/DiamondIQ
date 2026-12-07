import type { GMUniverse } from "./universeTypes";

export type GMInternationalSigningCalendar = {
  signingYear: number;
  signingPeriodStart: string;
  signingPeriodEnd: string;
};

function validDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function createInternationalSigningCalendar(
  signingYear: number
): GMInternationalSigningCalendar {
  if (
    !Number.isSafeInteger(signingYear) ||
    signingYear < 1901 ||
    signingYear > 9999
  ) {
    throw new Error("Invalid international signing year.");
  }

  return {
    signingYear,
    signingPeriodStart: signingYear + "-01-15",
    signingPeriodEnd: signingYear + "-12-15",
  };
}

export function validateInternationalSigningCalendar(
  calendar: GMInternationalSigningCalendar
): void {
  if (
    !Number.isSafeInteger(calendar.signingYear) ||
    calendar.signingYear < 1901 ||
    calendar.signingYear > 9999 ||
    !validDate(calendar.signingPeriodStart) ||
    !validDate(calendar.signingPeriodEnd)
  ) {
    throw new Error("Invalid international signing calendar.");
  }

  const year = String(calendar.signingYear) + "-";

  if (
    !calendar.signingPeriodStart.startsWith(year) ||
    !calendar.signingPeriodEnd.startsWith(year) ||
    calendar.signingPeriodStart >= calendar.signingPeriodEnd
  ) {
    throw new Error("Invalid international signing calendar sequence.");
  }
}

export function getInternationalSigningYear(
  universe: GMUniverse
): number {
  if (!validDate(universe.currentDate)) {
    throw new Error("Invalid franchise date.");
  }

  const calendarYear =
    Number(universe.currentDate.slice(0, 4));

  const calendar =
    createInternationalSigningCalendar(calendarYear);

  return universe.currentDate > calendar.signingPeriodEnd
    ? calendarYear + 1
    : calendarYear;
}

export function initializeInternationalSigningPeriod(
  universe: GMUniverse,
  calendar: GMInternationalSigningCalendar =
    createInternationalSigningCalendar(
      getInternationalSigningYear(universe)
    )
): GMUniverse {
  validateInternationalSigningCalendar(calendar);

  if (!validDate(universe.currentDate)) {
    throw new Error("Invalid franchise date.");
  }

  const existing = universe.internationalFreeAgency;

  if (existing) {
    if (
      existing.signingYear !== calendar.signingYear ||
      existing.signingPeriodStart !== calendar.signingPeriodStart ||
      existing.signingPeriodEnd !== calendar.signingPeriodEnd
    ) {
      throw new Error(
        "Archive the existing international signing period first."
      );
    }

    return universe;
  }

  if (universe.currentDate > calendar.signingPeriodEnd) {
    throw new Error("International signing period already ended.");
  }

  const updated = structuredClone(universe);

  updated.internationalFreeAgency = {
    modelVersion: 1,
    signingYear: calendar.signingYear,
    initializedDate: universe.currentDate,
    signingPeriodStart: calendar.signingPeriodStart,
    signingPeriodEnd: calendar.signingPeriodEnd,
    status:
      universe.currentDate < calendar.signingPeriodStart
        ? "scheduled"
        : "open",
    prospects: [],
    scoutingReports: [],
    scoutingResources: [],
    bonusPools: [],
    offers: [],
    signings: [],
    completedDate: null,
  };

  return updated;
}

export function isInternationalSigningPeriodOpen(
  universe: GMUniverse
): boolean {
  const state = universe.internationalFreeAgency;

  return Boolean(
    state &&
    state.status === "open" &&
    validDate(universe.currentDate) &&
    universe.currentDate >= state.signingPeriodStart &&
    universe.currentDate <= state.signingPeriodEnd
  );
}

export function synchronizeInternationalSigningCalendar(
  universe: GMUniverse
): GMUniverse {
  if (!validDate(universe.currentDate)) {
    throw new Error("Invalid franchise date.");
  }

  if (!universe.internationalFreeAgency) {
    return initializeInternationalSigningPeriod(universe);
  }

  const state = universe.internationalFreeAgency;

  validateInternationalSigningCalendar(state);

  if (state.status === "completed") {
    return universe;
  }

  if (universe.currentDate > state.signingPeriodEnd) {
    const updated = structuredClone(universe);
    const period = updated.internationalFreeAgency!;

    period.status = "completed";
    period.completedDate = universe.currentDate;

    for (const prospect of period.prospects) {
      if (prospect.status === "available") {
        prospect.status = "unsigned";
      }
    }

    for (const offer of period.offers) {
      if (offer.status === "pending") {
        offer.status = "expired";
        offer.decisionDate = universe.currentDate;
      }
    }

    for (const pool of period.bonusPools) {
      pool.committedBonusMillions = 0;
    }

    return updated;
  }

  if (
    state.status === "scheduled" &&
    universe.currentDate >= state.signingPeriodStart
  ) {
    const updated = structuredClone(universe);
    updated.internationalFreeAgency!.status = "open";
    return updated;
  }

  return universe;
}

export function archiveInternationalSigningPeriod(
  universe: GMUniverse
): GMUniverse {
  const state = universe.internationalFreeAgency;

  if (!state) return universe;

  if (state.status !== "completed") {
    throw new Error(
      "Complete the international signing period before archiving."
    );
  }

  const updated = structuredClone(universe);

  const history =
    updated.internationalFreeAgencyHistory ?? {
      modelVersion: 1 as const,
      completedPeriods: [],
    };

  if (
    history.completedPeriods.some(
      period => period.signingYear === state.signingYear
    )
  ) {
    throw new Error(
      "International signing period already archived."
    );
  }

  history.completedPeriods.push(
    structuredClone(state)
  );

  updated.internationalFreeAgencyHistory = history;

  delete updated.internationalFreeAgency;

  return updated;
}

export function advanceInternationalSigningCalendar(
  universe: GMUniverse
): GMUniverse {
  let current =
    synchronizeInternationalSigningCalendar(universe);

  if (
    current.internationalFreeAgency?.status === "completed"
  ) {
    current = archiveInternationalSigningPeriod(current);

    current =
      initializeInternationalSigningPeriod(current);
  }

  return current;
}
