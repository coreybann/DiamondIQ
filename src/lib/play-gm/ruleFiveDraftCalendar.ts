import type { GMUniverse } from "./universeTypes";

import type {
  GMRuleFiveDraftState,
} from "./ruleFiveDraftTypes";

import {
  buildRuleFiveLeaguePools,
} from "./buildRuleFivePlayerPools";

import {
  refreshRuleFiveProfessionalService,
} from "./trackRuleFiveProfessionalService";

export type GMRuleFiveCalendar = {
  season: number;
  protectionPeriodStart: string;
  protectionDeadline: string;
  draftDate: string;
};

function validDate(value: string): boolean {
  const parsed = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function createSimulatedRuleFiveCalendar(
  season: number
): GMRuleFiveCalendar {
  if (
    !Number.isSafeInteger(season) ||
    season < 1901 ||
    season > 9999
  ) {
    throw new Error("Invalid Rule 5 draft season.");
  }

  const offseasonYear = season - 1;

  // Provisional offseason dates.
  // The draft belongs to the upcoming championship season.
  const decemberFirst = new Date(
    Date.UTC(offseasonYear, 11, 1)
  );

  const firstWednesday =
    1 + (3 - decemberFirst.getUTCDay() + 7) % 7;

  const draftDay = firstWednesday + 7;

  return {
    season,
    protectionPeriodStart:
      offseasonYear + "-11-01",
    protectionDeadline:
      offseasonYear + "-11-20",
    draftDate:
      offseasonYear + "-12-" +
      String(draftDay).padStart(2, "0"),
  };
}

export function validateRuleFiveCalendar(
  calendar: GMRuleFiveCalendar
): void {
  if (
    !Number.isSafeInteger(calendar.season) ||
    calendar.season < 1901 ||
    calendar.season > 9999 ||
    !validDate(calendar.protectionPeriodStart) ||
    !validDate(calendar.protectionDeadline) ||
    !validDate(calendar.draftDate)
  ) {
    throw new Error("Invalid Rule 5 calendar.");
  }

  if (
    calendar.protectionPeriodStart >=
      calendar.protectionDeadline ||
    calendar.protectionDeadline >= calendar.draftDate
  ) {
    throw new Error("Invalid Rule 5 calendar sequence.");
  }

  const year = String(calendar.season - 1);

  if (
    !calendar.protectionPeriodStart.startsWith(year + "-") ||
    !calendar.protectionDeadline.startsWith(year + "-") ||
    !calendar.draftDate.startsWith(year + "-")
  ) {
    throw new Error("Rule 5 calendar season mismatch.");
  }
}

export function initializeRuleFiveDraftCalendar(
  universe: GMUniverse,
  calendar: GMRuleFiveCalendar =
    createSimulatedRuleFiveCalendar(universe.season)
): GMUniverse {
  validateRuleFiveCalendar(calendar);

  if (calendar.season !== universe.season) {
    throw new Error("Rule 5 franchise season mismatch.");
  }

  if (!validDate(universe.currentDate)) {
    throw new Error("Invalid franchise calendar date.");
  }

  if (universe.ruleFiveDraft) {
    const existing = universe.ruleFiveDraft;

    if (existing.season !== universe.season) {
      throw new Error(
        "Previous Rule 5 draft must be archived."
      );
    }

    if (
      existing.protectionDeadline !==
        calendar.protectionDeadline ||
      existing.draftDate !== calendar.draftDate
    ) {
      throw new Error(
        "Existing Rule 5 calendar cannot be replaced."
      );
    }

    return universe;
  }

  if (universe.currentDate > calendar.protectionDeadline) {
    throw new Error(
      "Rule 5 protection deadline already passed."
    );
  }

  const updated = structuredClone(universe);

  const draft: GMRuleFiveDraftState = {
    modelVersion: 1,
    season: calendar.season,
    initializedDate: universe.currentDate,
    protectionDeadline: calendar.protectionDeadline,
    draftDate: calendar.draftDate,
    status:
      universe.currentDate < calendar.protectionPeriodStart
        ? "scheduled"
        : "protection-period",
    eligibilityRecords: [],
    picks: [],
    currentSelectionNumber: null,
    completedDate: null,
  };

  updated.ruleFiveDraft = draft;

  return updated;
}

export function isRuleFiveProtectionPeriodOpen(
  universe: GMUniverse,
  calendar: GMRuleFiveCalendar =
    createSimulatedRuleFiveCalendar(universe.season)
): boolean {
  validateRuleFiveCalendar(calendar);

  const draft = universe.ruleFiveDraft;

  return Boolean(
    draft &&
    draft.season === universe.season &&
    calendar.season === universe.season &&
    draft.protectionDeadline === calendar.protectionDeadline &&
    draft.draftDate === calendar.draftDate &&
    draft.status === "protection-period" &&
    universe.currentDate >= calendar.protectionPeriodStart &&
    universe.currentDate <= draft.protectionDeadline
  );
}

export function synchronizeRuleFiveDraftCalendar(
  universe: GMUniverse,
  calendar: GMRuleFiveCalendar =
    createSimulatedRuleFiveCalendar(universe.season)
): GMUniverse {
  const initialized =
    initializeRuleFiveDraftCalendar(universe, calendar);

  const draft = initialized.ruleFiveDraft!;

  if (
    draft.status === "ready" ||
    draft.status === "in-progress" ||
    draft.status === "completed"
  ) {
    return initialized;
  }

  if (initialized.currentDate > draft.protectionDeadline) {
    // Do not silently reconstruct a missed deadline.
    const deadlineDate = new Date(
      draft.protectionDeadline + "T00:00:00Z"
    );

    deadlineDate.setUTCDate(
      deadlineDate.getUTCDate() + 1
    );

    const finalizationDate =
      deadlineDate.toISOString().slice(0, 10);

    if (initialized.currentDate !== finalizationDate) {
      throw new Error(
        "Rule 5 protection finalization date missed."
      );
    }

    const updated =
      refreshRuleFiveProfessionalService(initialized);

    const pools = buildRuleFiveLeaguePools(updated);

    updated.ruleFiveDraft!.eligibilityRecords =
      pools.flatMap(pool => [
        ...pool.protectedPlayers,
        ...pool.exposedPlayers,
        ...pool.ineligiblePlayers,
        ...pool.unknownServicePlayers,
      ]);

    updated.ruleFiveDraft!.status = "ready";

    return updated;
  }

  if (
    draft.status === "scheduled" &&
    initialized.currentDate >=
      calendar.protectionPeriodStart
  ) {
    const updated = structuredClone(initialized);

    updated.ruleFiveDraft!.status =
      "protection-period";

    return updated;
  }

  return initialized;
}

export function isRuleFiveDraftDay(
  universe: GMUniverse
): boolean {
  const draft = universe.ruleFiveDraft;

  return Boolean(
    draft &&
    draft.season === universe.season &&
    universe.currentDate === draft.draftDate &&
    (
      draft.status === "ready" ||
      draft.status === "in-progress"
    )
  );
}
