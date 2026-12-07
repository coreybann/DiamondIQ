export const GM_MINOR_LEAGUE_LEVELS = [
  "AAA",
  "AA",
  "High-A",
  "Single-A",
] as const;

export type GMMinorLeagueLevel =
  typeof GM_MINOR_LEAGUE_LEVELS[number];

export type GMMinorLeagueAssignment = {
  playerId: number;
  organizationId: number;
  level: GMMinorLeagueLevel;
  assignedDate: string;
};

export type GMMinorLeagueBattingStats = {
  games: number;
  plateAppearances: number;
  atBats: number;
  runs: number;
  hits: number;
  doubles: number;
  triples: number;
  homeRuns: number;
  runsBattedIn: number;
  walks: number;
  strikeouts: number;
  hitByPitch: number;
  sacrificeFlies: number;
  stolenBases: number;
  caughtStealing: number;
  totalBases: number;
};

export type GMMinorLeaguePitchingStats = {
  games: number;
  gamesStarted: number;
  outsRecorded: number;
  battersFaced: number;
  hitsAllowed: number;
  runsAllowed: number;
  earnedRuns: number;
  walksAllowed: number;
  strikeouts: number;
  homeRunsAllowed: number;
  hitBatters: number;
};

export type GMMinorLeaguePlayerStatistics = {
  playerId: number;
  organizationId: number;
  level: GMMinorLeagueLevel;
  season: number;
  batting: GMMinorLeagueBattingStats | null;
  pitching: GMMinorLeaguePitchingStats | null;
};

export type GMMinorLeagueAffiliateRecord = {
  organizationId: number;
  level: GMMinorLeagueLevel;
  wins: number;
  losses: number;
  runsScored: number;
  runsAllowed: number;
};

export type GMMinorLeagueSimulationState = {
  modelVersion: 1;
  season: number;
  initializedDate: string;
  lastSimulatedDate: string | null;
  assignments: GMMinorLeagueAssignment[];
  statistics: GMMinorLeaguePlayerStatistics[];
  affiliateRecords: GMMinorLeagueAffiliateRecord[];
  processedDates: string[];
};

export function createMinorLeagueSimulationState(
  season: number,
  initializedDate: string
): GMMinorLeagueSimulationState {
  if (
    !Number.isSafeInteger(season) ||
    season < 1 ||
    season > 9999
  ) {
    throw new Error("Invalid minor league season.");
  }

  const timestamp = Date.parse(initializedDate);

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !==
      initializedDate
  ) {
    throw new Error("Invalid initialization date.");
  }

  return {
    modelVersion: 1,
    season,
    initializedDate,
    lastSimulatedDate: null,
    assignments: [],
    statistics: [],
    affiliateRecords: [],
    processedDates: [],
  };
}


export type GMMinorLeagueSeasonArchive = {
  season: number;
  archivedDate: string;
  statistics: GMMinorLeaguePlayerStatistics[];
  affiliateRecords: GMMinorLeagueAffiliateRecord[];
  processedDates: string[];
};

export type GMMinorLeagueSeasonHistory = {
  modelVersion: 1;
  archives: GMMinorLeagueSeasonArchive[];
};
