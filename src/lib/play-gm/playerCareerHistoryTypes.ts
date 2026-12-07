export type GMCareerDataSource =
  | "historical"
  | "simulated";

export type GMCareerStatistics =
  Record<string, number | null>;

export type GMCareerSeasonRecord = {
  season: number;
  source: GMCareerDataSource;
  teamIds: number[];
  regularSeasonBatting: GMCareerStatistics | null;
  regularSeasonPitching: GMCareerStatistics | null;
  regularSeasonFielding: GMCareerStatistics | null;
  postseasonBatting: GMCareerStatistics | null;
  postseasonPitching: GMCareerStatistics | null;
  postseasonFielding: GMCareerStatistics | null;
  completed: boolean;
};

export type GMCareerOrganizationRecord = {
  teamId: number;
  joinedDate: string | null;
  departedDate: string | null;
  source: GMCareerDataSource;
};

export type GMCareerTransactionRecord = {
  transactionId: string;
  date: string;
  type: "trade" | "signing" | "release" | "roster-move";
  teamIds: number[];
  description: string;
};

export type GMCareerContractRecord = {
  id: string;
  teamId: number;
  signedDate: string | null;
  startSeason: number;
  endSeason: number | null;
  guaranteedValueMillions: number | null;
  annualSalaryMillions: number | null;
  contractType: "major-league" | "minor-league" | "unknown";
  source: GMCareerDataSource;
};

export type GMCareerEarningsRecord = {
  season: number;
  salaryEarnedMillions: number | null;
  bonusesEarnedMillions: number | null;
  source: GMCareerDataSource;
};

export type GMCareerMilestone = {
  id: string;
  date: string;
  season: number;
  category:
    | "debut"
    | "statistical"
    | "achievement"
    | "retirement";
  description: string;
  value: number | null;
};

export type GMCareerPlayerIdentity = {
  playerId: number;
  name: string;
  position: string;
  bats: string;
  throws: string;
};

export type GMPlayerCareerRecord = {
  identity: GMCareerPlayerIdentity;
  firstTrackedDate: string;
  lastUpdatedDate: string;
  status: "active" | "retired";
  debutDate: string | null;
  retirementDate: string | null;
  seasons: GMCareerSeasonRecord[];
  organizations: GMCareerOrganizationRecord[];
  transactions: GMCareerTransactionRecord[];
  contracts: GMCareerContractRecord[];
  earnings: GMCareerEarningsRecord[];
  milestones: GMCareerMilestone[];
};

export type GMPlayerCareerHistory = {
  modelVersion: 1;
  initializedDate: string;
  lastUpdatedDate: string;
  players: GMPlayerCareerRecord[];
};
