import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurScoutingResource,
  GMAmateurScoutingReport,
} from "./amateurDraftTypes";

import {
  recordAmateurScouting,
  getAmateurScoutingReport,
} from "./recordAmateurScouting";

export const DEFAULT_DAILY_SCOUTING_CAPACITY = 20;

export type GMScoutingAssignmentResult = {
  universe: GMUniverse;
  report: GMAmateurScoutingReport;
  observationAdded: boolean;
  observationsRemaining: number;
};

export function getScoutingResources(
  universe: GMUniverse,
  teamId: number
): GMAmateurScoutingResource {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown scouting organization.");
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
    throw new Error("Invalid scouting resource date.");
  }

  const records = (
    draft.scoutingResources ?? []
  ).filter(item => item.teamId === teamId);

  if (records.length > 1) {
    throw new Error("Duplicate scouting resource records.");
  }

  const previous = records[0];

  if (!previous) {
    const reports = draft.scoutingReports.filter(
      report => report.teamId === teamId
    );

    const observationsUsed = reports.filter(
      report => report.evaluatedDate === date
    ).length;

    const seasonObservations = reports.reduce(
      (total, report) =>
        total + (report.observationCount ?? 1),
      0
    );

    return {
      teamId,
      date,
      dailyCapacity: DEFAULT_DAILY_SCOUTING_CAPACITY,
      observationsUsed,
      seasonObservations,
    };
  }

  if (previous.date > date) {
    throw new Error("Scouting resources cannot move backward.");
  }

  if (
    !Number.isSafeInteger(previous.dailyCapacity) ||
    previous.dailyCapacity <= 0 ||
    !Number.isSafeInteger(previous.observationsUsed) ||
    previous.observationsUsed < 0 ||
    !Number.isSafeInteger(previous.seasonObservations) ||
    previous.seasonObservations < previous.observationsUsed
  ) {
    throw new Error("Invalid stored scouting resources.");
  }

  if (previous.date === date) {
    return previous;
  }

  return {
    ...previous,
    date,
    observationsUsed: 0,
  };
}

export function assignAmateurScouting(
  universe: GMUniverse,
  prospectId: string,
  teamId: number,
  franchiseSeed: string
): GMScoutingAssignmentResult {
  const resources = getScoutingResources(
    universe,
    teamId
  );

  const previous = getAmateurScoutingReport(
    universe,
    prospectId,
    teamId
  );

  const alreadyObserved =
    previous !== null &&
    (
      previous.evaluatedDate === universe.currentDate ||
      (previous.observationCount ?? 1) >= 100
    );

  if (
    !alreadyObserved &&
    resources.observationsUsed >= resources.dailyCapacity
  ) {
    throw new Error("Daily scouting capacity exhausted.");
  }

  const result = recordAmateurScouting(
    universe,
    prospectId,
    teamId,
    franchiseSeed,
    50
  );

  if (!result.observationAdded) {
    return {
      ...result,
      observationsRemaining: Math.max(
        0,
        resources.dailyCapacity -
        resources.observationsUsed
      ),
    };
  }

  const updated: GMAmateurScoutingResource = {
    ...resources,
    observationsUsed:
      resources.observationsUsed + 1,
    seasonObservations:
      resources.seasonObservations + 1,
  };

  const draft = result.universe.amateurDraft!;

  return {
    universe: {
      ...result.universe,
      amateurDraft: {
        ...draft,
        scoutingResources: [
          ...(draft.scoutingResources ?? []).filter(
            item => item.teamId !== teamId
          ),
          updated,
        ],
      },
    },
    report: result.report,
    observationAdded: true,
    observationsRemaining: Math.max(
      0,
      updated.dailyCapacity -
      updated.observationsUsed
    ),
  };
}
