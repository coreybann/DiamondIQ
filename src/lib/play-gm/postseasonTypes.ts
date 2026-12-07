export type GMPostseasonLeague =
  | "AL"
  | "NL";

export type GMPostseasonRound =
  | "wild-card"
  | "division-series"
  | "championship-series"
  | "world-series";

export type GMPostseasonStatus =
  | "awaiting-qualification"
  | "qualified"
  | "in-progress"
  | "completed";

export type GMPostseasonSeriesStatus =
  | "scheduled"
  | "in-progress"
  | "completed";

export type GMPostseasonQualifier = {
  teamId: number;
  league: GMPostseasonLeague;
  divisionId: number;
  seed: number;
  qualification: "division-winner" | "wild-card";
  regularSeasonWins: number;
  regularSeasonLosses: number;
  eliminated: boolean;
  eliminatedRound: GMPostseasonRound | null;
};

export type GMPostseasonSeries = {
  id: string;
  season: number;
  round: GMPostseasonRound;
  league: GMPostseasonLeague | null;
  higherSeedTeamId: number;
  lowerSeedTeamId: number;
  homeFieldTeamId: number;
  bestOf: 3 | 5 | 7;
  winsRequired: number;
  higherSeedWins: number;
  lowerSeedWins: number;
  gameIds: string[];
  completedGameIds: string[];
  status: GMPostseasonSeriesStatus;
  winnerTeamId: number | null;
  loserTeamId: number | null;
  startDate: string | null;
  completedDate: string | null;
};

export type GMPostseasonState = {
  modelVersion: 1;
  season: number;
  initializedDate: string;
  status: GMPostseasonStatus;
  currentRound: GMPostseasonRound | null;
  qualifiers: GMPostseasonQualifier[];
  series: GMPostseasonSeries[];
  processedGameIds: string[];
  americanLeagueChampionTeamId: number | null;
  nationalLeagueChampionTeamId: number | null;
  worldSeriesChampionTeamId: number | null;
  worldSeriesRunnerUpTeamId: number | null;
  completedDate: string | null;
};
