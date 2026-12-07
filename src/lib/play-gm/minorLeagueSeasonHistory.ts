import type {
  GMUniverse,
} from "./universeTypes";

import {
  createMinorLeagueSimulationState,
  type GMMinorLeagueSeasonArchive,
  type GMMinorLeaguePlayerStatistics,
} from "./minorLeagueSimulationTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "./manageMinorLeagueAssignments";

import {
  createEmptyMinorLeagueBattingStats,
  accumulateMinorLeagueBattingStats,
  calculateMinorLeagueBattingRates,
} from "./simulateMinorLeagueHitting";

import {
  createEmptyMinorLeaguePitchingStats,
  accumulateMinorLeaguePitchingStats,
  calculateMinorLeaguePitchingRates,
} from "./simulateMinorLeaguePitching";

export function rolloverMinorLeagueSeason(
  universe: GMUniverse
): GMUniverse {
  const state = universe.minorLeagueSimulation;

  if (!state) {
    return synchronizeMinorLeagueAssignments(universe);
  }

  if (state.season === universe.season) {
    return universe;
  }

  if (universe.season !== state.season + 1) {
    throw new Error(
      "Invalid minor league season transition."
    );
  }

  const history =
    universe.minorLeagueSeasonHistory ?? {
      modelVersion: 1 as const,
      archives: [],
    };

  if (
    history.archives.some(
      archive => archive.season === state.season
    )
  ) {
    throw new Error(
      "Minor league season already archived."
    );
  }

  const archive: GMMinorLeagueSeasonArchive = {
    season: state.season,
    archivedDate: universe.currentDate,
    statistics: structuredClone(state.statistics),
    affiliateRecords:
      structuredClone(state.affiliateRecords),
    processedDates: [...state.processedDates],
  };

  const nextState =
    createMinorLeagueSimulationState(
      universe.season,
      universe.currentDate
    );

  nextState.assignments =
    state.assignments.map(assignment => ({
      ...assignment,
      assignedDate: universe.currentDate,
    }));

  return synchronizeMinorLeagueAssignments({
    ...universe,

    minorLeagueSeasonHistory: {
      ...history,
      archives: [
        ...history.archives,
        archive,
      ].sort((a, b) => a.season - b.season),
    },

    minorLeagueSimulation: nextState,
  });
}

export function getMinorLeagueSeasonArchive(
  universe: GMUniverse,
  season: number
): GMMinorLeagueSeasonArchive | null {
  const archive =
    universe.minorLeagueSeasonHistory
      ?.archives.find(
        record => record.season === season
      );

  return archive
    ? structuredClone(archive)
    : null;
}

export function getMinorLeagueCareerStatistics(
  universe: GMUniverse,
  playerId: number
): GMMinorLeaguePlayerStatistics[] {
  const archived = (
    universe.minorLeagueSeasonHistory?.archives ?? []
  ).flatMap(archive => archive.statistics);

  const current =
    universe.minorLeagueSimulation?.statistics ?? [];

  return structuredClone(
    [...archived, ...current]
      .filter(record => record.playerId === playerId)
      .sort(
        (a, b) =>
          a.season - b.season ||
          a.organizationId - b.organizationId ||
          a.level.localeCompare(b.level)
      )
  );
}

export function getMinorLeagueCareerTotals(
  universe: GMUniverse,
  playerId: number
) {
  const records =
    getMinorLeagueCareerStatistics(
      universe, playerId
    );

  const battingRecords = records.filter(
    record => record.batting !== null
  );

  const pitchingRecords = records.filter(
    record => record.pitching !== null
  );

  const batting = battingRecords.length > 0
    ? battingRecords.reduce(
        (total, record) =>
          accumulateMinorLeagueBattingStats(
            total, record.batting!
          ),
        createEmptyMinorLeagueBattingStats()
      )
    : null;

  const pitching = pitchingRecords.length > 0
    ? pitchingRecords.reduce(
        (total, record) =>
          accumulateMinorLeaguePitchingStats(
            total, record.pitching!
          ),
        createEmptyMinorLeaguePitchingStats()
      )
    : null;

  return {
    playerId,

    seasons: [
      ...new Set(records.map(record => record.season)),
    ],

    batting,
    pitching,

    battingRates: batting
      ? calculateMinorLeagueBattingRates(batting)
      : null,

    pitchingRates: pitching
      ? calculateMinorLeaguePitchingRates(pitching)
      : null,
  };
}
