import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonTeamStatistics,
} from "./calculatePostseasonStatistics";

type Simulation = NonNullable<
  GMUniverse["gameSimulation"]
>;

export type GMArchivedTeamRoster = {
  teamId: number;
  teamName: string;
  abbreviation: string;
  playerIds: number[];
  payrollMillions: number;
  payrollKnown: boolean;
};

export type GMArchivedSeason = {
  modelVersion: 1;
  season: number;
  archivedDate: string;
  regularSeasonCompletedDate: string;
  postseasonCompletedDate: string;
  americanLeagueChampionTeamId: number;
  nationalLeagueChampionTeamId: number;
  worldSeriesChampionTeamId: number;
  worldSeriesRunnerUpTeamId: number;
  standings: NonNullable<
    Simulation["simulatedStandings"]
  >;
  seasonStatistics:
    NonNullable<Simulation["seasonStatistics"]> | null;
  postseason: NonNullable<GMUniverse["postseason"]>;
  postseasonStatistics: GMPostseasonTeamStatistics[];
  teamRosters: GMArchivedTeamRoster[];
  players: GMUniverse["players"];
  transactions: GMUniverse["transactions"];
};

export type GMSeasonHistory = {
  modelVersion: 1;
  initializedDate: string;
  archives: GMArchivedSeason[];
};
