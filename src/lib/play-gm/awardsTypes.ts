export type GMAwardLeague = "AL" | "NL";

export const GM_AWARD_TYPES = [
  "mvp",
  "cy-young",
  "rookie-of-the-year",
  "silver-slugger",
  "gold-glove",
] as const;

export type GMAwardType =
  typeof GM_AWARD_TYPES[number];

export type GMAwardPosition =
  | "C"
  | "1B"
  | "2B"
  | "3B"
  | "SS"
  | "LF"
  | "CF"
  | "RF"
  | "OF"
  | "DH"
  | "P"
  | "UTIL";

export type GMAwardCandidate = {
  playerId: number;
  playerName: string;
  teamId: number;
  league: GMAwardLeague;
  awardType: GMAwardType;
  position: GMAwardPosition | null;
  score: number;
  statistics: Record<string, number | null>;
  eligible: boolean;
  eligibilityReason: string;
};

export type GMAwardVoteResult = {
  playerId: number;
  firstPlaceVotes: number;
  totalPoints: number;
  rank: number;
};

export type GMAwardResult = {
  id: string;
  season: number;
  league: GMAwardLeague;
  awardType: GMAwardType;
  position: GMAwardPosition | null;
  announcedDate: string;
  winnerPlayerId: number;
  winnerPlayerName: string;
  winnerTeamId: number;
  votingResults: GMAwardVoteResult[];
};

export type GMLeagueLeaderCategory =
  | "batting-average"
  | "home-runs"
  | "runs-batted-in"
  | "hits"
  | "runs"
  | "on-base-percentage"
  | "slugging-percentage"
  | "ops"
  | "strikeouts"
  | "innings-pitched"
  | "era"
  | "whip"
  | "wins"
  | "saves";

export type GMLeagueLeader = {
  season: number;
  league: GMAwardLeague;
  category: GMLeagueLeaderCategory;
  playerId: number;
  playerName: string;
  teamId: number;
  value: number;
  rank: number;
};

export type GMAllStarSelection = {
  playerId: number;
  playerName: string;
  teamId: number;
  league: GMAwardLeague;
  position: GMAwardPosition;
  role: "starter" | "reserve" | "pitcher";
  selectionMethod:
    | "voting"
    | "performance"
    | "team-representation"
    | "replacement";
  selectionDate: string;
  status:
    | "selected"
    | "withdrawn"
    | "replaced";
};

export type GMAllStarGameResult = {
  gameId: string;
  season: number;
  date: string;
  hostTeamId: number | null;
  americanLeagueRuns: number;
  nationalLeagueRuns: number;
  winningLeague: GMAwardLeague;
  innings: number;
  mvpPlayerId: number | null;
};

export type GMAllStarState = {
  season: number;
  gameDate: string | null;
  hostTeamId: number | null;
  status:
    | "scheduled"
    | "selection"
    | "rosters-finalized"
    | "completed";
  selections: GMAllStarSelection[];
  result: GMAllStarGameResult | null;
};

export type GMAwardsSeasonState = {
  modelVersion: 1;
  season: number;
  initializedDate: string;
  status:
    | "tracking"
    | "voting"
    | "completed";
  candidates: GMAwardCandidate[];
  results: GMAwardResult[];
  leagueLeaders: GMLeagueLeader[];
  allStar: GMAllStarState;
};

export type GMArchivedAwardsSeason = {
  season: number;
  archivedDate: string;
  results: GMAwardResult[];
  leagueLeaders: GMLeagueLeader[];
  allStar: GMAllStarState;
};

export type GMAwardsHistory = {
  modelVersion: 1;
  seasons: GMArchivedAwardsSeason[];
};
