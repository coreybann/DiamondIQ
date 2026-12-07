import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurScoutingReport,
} from "./amateurDraftTypes";

import {
  evaluateAmateurProspect,
} from "./evaluateAmateurProspect";

export type GMScoutingObservationResult = {
  universe: GMUniverse;
  report: GMAmateurScoutingReport;
  observationAdded: boolean;
};

export function getAmateurScoutingReport(
  universe: GMUniverse,
  prospectId: string,
  teamId: number
): GMAmateurScoutingReport | null {
  const reports = (
    universe.amateurDraft?.scoutingReports ?? []
  ).filter(
    report =>
      report.prospectId === prospectId &&
      report.teamId === teamId
  );

  if (reports.length > 1) {
    throw new Error("Duplicate amateur scouting reports.");
  }

  return reports[0] ?? null;
}

export function recordAmateurScouting(
  universe: GMUniverse,
  prospectId: string,
  teamId: number,
  franchiseSeed: string,
  scoutingQuality = 50
): GMScoutingObservationResult {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  const date = universe.currentDate;

  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date
  ) {
    throw new Error("Invalid scouting observation date.");
  }

  const previous = getAmateurScoutingReport(
    universe,
    prospectId,
    teamId
  );

  const previousCount = previous
    ? previous.observationCount ?? 1
    : 0;

  if (
    !Number.isSafeInteger(previousCount) ||
    previousCount < 0 ||
    previousCount > 100 ||
    (previous !== null && previousCount === 0)
  ) {
    throw new Error("Invalid stored scouting observation count.");
  }

  if (previous && previous.evaluatedDate > date) {
    throw new Error("Scouting observations cannot move backward.");
  }

  const alreadyObserved =
    previous !== null &&
    (
      previous.evaluatedDate === date ||
      previousCount >= 100
    );

  const observationCount = alreadyObserved
    ? previousCount
    : previousCount + 1;

  const evaluated = evaluateAmateurProspect(
    universe,
    prospectId,
    teamId,
    franchiseSeed,
    {
      scoutingQuality,
      observationCount,
    }
  );

  if (alreadyObserved && previous) {
    return {
      universe,
      report: previous,
      observationAdded: false,
    };
  }

  const report: GMAmateurScoutingReport = {
    ...evaluated,
    observationCount,
    scoutingQuality,
  };

  const scoutingReports = previous
    ? draft.scoutingReports.map(item =>
        item.prospectId === prospectId &&
        item.teamId === teamId
          ? report
          : item
      )
    : [
        ...draft.scoutingReports,
        report,
      ];

  return {
    universe: {
      ...universe,
      amateurDraft: {
        ...draft,
        scoutingReports,
      },
    },
    report,
    observationAdded: true,
  };
}
