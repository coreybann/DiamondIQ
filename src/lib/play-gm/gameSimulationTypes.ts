import type { GMGameBoxScore } from "./buildGameBoxScore";

import type { GMSimulatedStandings } from "./accumulateSimulatedStandings";

import type { GMSeasonStatistics } from "./accumulateSeasonStatistics";

export type GMGameType =
  | "spring-training"
  | "regular-season"
  | "postseason";

export type GMGameStatus =
  | "scheduled"
  | "completed"
  | "postponed"
  | "cancelled";

export type GMGameResult = {
  homeRuns: number;
  awayRuns: number;
  innings: number;
  winningTeamId: number | null;
  losingTeamId: number | null;
  completedDate: string;
};

export type GMScheduledGame = {
  id: string;
  season: number;
  date: string;
  gameType: GMGameType;
  homeTeamId: number;
  awayTeamId: number;
  status: GMGameStatus;
  gameNumber: number;
  scheduledInnings: number;
  source: "mlb-schedule" | "simulated";
  result: GMGameResult | null;
};

export type GMGameSimulationState = {
  boxScores?: GMGameBoxScore[];
  simulatedStandings?: GMSimulatedStandings;
  seasonStatistics?: GMSeasonStatistics;
  season: number;
  modelVersion: number;
  scheduleSource: "mlb-schedule" | "simulated" | "mixed";
  games: GMScheduledGame[];
  lastSimulatedDate: string | null;
};
