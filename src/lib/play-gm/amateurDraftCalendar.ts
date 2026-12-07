import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftStatus,
} from "./amateurDraftTypes";

import {
  initializeAmateurDraft,
} from "./initializeAmateurDraft";

export type GMAmateurDraftCalendar = {
  season: number;
  scoutingStartDate: string;
  draftStartDate: string;
  draftEndDate: string;
  signingDeadline: string;
  source: "official" | "simulated";
};

function parseDate(date: string): number {
  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date
  ) {
    throw new Error("Invalid amateur draft calendar date.");
  }

  return timestamp;
}

export function createSimulatedDraftCalendar(
  season: number
): GMAmateurDraftCalendar {
  if (
    !Number.isSafeInteger(season) ||
    season < 2022 ||
    season > 9999
  ) {
    throw new Error("Invalid modern draft season.");
  }

  return {
    season,
    scoutingStartDate: `${season}-01-01`,
    draftStartDate: `${season}-07-11`,
    draftEndDate: `${season}-07-12`,
    signingDeadline: `${season}-08-01`,
    source: "simulated",
  };
}

export function validateDraftCalendar(
  calendar: GMAmateurDraftCalendar
): void {
  if (
    !Number.isSafeInteger(calendar.season) ||
    calendar.season < 2022 ||
    calendar.season > 9999
  ) {
    throw new Error("Invalid draft calendar season.");
  }

  if (
    calendar.source !== "official" &&
    calendar.source !== "simulated"
  ) {
    throw new Error("Invalid draft calendar source.");
  }

  const dates = [
    calendar.scoutingStartDate,
    calendar.draftStartDate,
    calendar.draftEndDate,
    calendar.signingDeadline,
  ];

  const timestamps = dates.map(parseDate);

  if (
    dates.some(
      date =>
        Number(date.slice(0, 4)) !==
        calendar.season
    )
  ) {
    throw new Error("Draft dates must match draft season.");
  }

  if (
    timestamps[0] >= timestamps[1] ||
    timestamps[1] > timestamps[2] ||
    timestamps[2] >= timestamps[3]
  ) {
    throw new Error("Invalid draft calendar chronology.");
  }
}

export function getScheduledDraftStatus(
  calendar: GMAmateurDraftCalendar,
  date: string
): GMDraftStatus {
  validateDraftCalendar(calendar);

  const timestamp = parseDate(date);

  if (
    timestamp <
    parseDate(calendar.scoutingStartDate)
  ) {
    return "scheduled";
  }

  if (
    timestamp <
    parseDate(calendar.draftStartDate)
  ) {
    return "scouting";
  }

  if (
    timestamp <=
    parseDate(calendar.draftEndDate)
  ) {
    return "in-progress";
  }

  if (
    timestamp <=
    parseDate(calendar.signingDeadline)
  ) {
    return "signing-period";
  }

  return "completed";
}

export function synchronizeAmateurDraftCalendar(
  universe: GMUniverse,
  calendar: GMAmateurDraftCalendar
): GMUniverse {
  validateDraftCalendar(calendar);

  if (calendar.season !== universe.season) {
    throw new Error("Draft calendar season mismatch.");
  }

  const current =
    initializeAmateurDraft(universe);

  const draft = current.amateurDraft!;

  if (
    (draft.draftStartDate !== null &&
      draft.draftStartDate !== calendar.draftStartDate) ||
    (draft.draftEndDate !== null &&
      draft.draftEndDate !== calendar.draftEndDate) ||
    (draft.signingDeadline !== null &&
      draft.signingDeadline !== calendar.signingDeadline)
  ) {
    throw new Error("Existing draft calendar cannot be replaced.");
  }

  let status = getScheduledDraftStatus(
    calendar,
    current.currentDate
  );

  const selectionsResolved =
    draft.picks.length > 0 &&
    draft.picks.every(
      pick => pick.status !== "pending"
    );

  const signingsResolved =
    draft.picks
      .filter(pick => pick.status === "selected")
      .every(pick =>
        draft.signings.some(signing =>
          signing.pickId === pick.id &&
          (
            signing.status === "signed" ||
            signing.status === "unsigned"
          )
        )
      ) &&
    draft.signings.every(signing =>
      signing.status === "signed" ||
      signing.status === "unsigned"
    );

  if (
    (
      status === "signing-period" ||
      status === "completed"
    ) &&
    !selectionsResolved
  ) {
    status = "in-progress";
  }

  if (
    status === "completed" &&
    !signingsResolved
  ) {
    status = "signing-period";
  }

  const statusOrder: GMDraftStatus[] = [
    "scheduled",
    "scouting",
    "in-progress",
    "signing-period",
    "completed",
  ];

  if (
    statusOrder.indexOf(status) <
    statusOrder.indexOf(draft.status)
  ) {
    throw new Error("Draft phase cannot move backward.");
  }

  if (
    draft.status === status &&
    draft.draftStartDate === calendar.draftStartDate &&
    draft.draftEndDate === calendar.draftEndDate &&
    draft.signingDeadline === calendar.signingDeadline
  ) {
    return current;
  }

  return {
    ...current,
    amateurDraft: {
      ...draft,
      status,
      draftStartDate: calendar.draftStartDate,
      draftEndDate: calendar.draftEndDate,
      signingDeadline: calendar.signingDeadline,
    },
  };
}
