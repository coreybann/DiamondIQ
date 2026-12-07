export type GMDefensivePosition =
  | "C"
  | "1B"
  | "2B"
  | "3B"
  | "SS"
  | "LF"
  | "CF"
  | "RF"
  | "DH";

export type GMLineupOpponentHand = "L" | "R";

export type GMLineupSlot = {
  battingOrder: number;
  playerId: number;
  defensivePosition: GMDefensivePosition;
};

export type GMBattingLineup = {
  opponentHand: GMLineupOpponentHand;
  slots: GMLineupSlot[];
};

export type GMBullpenRole =
  | "closer"
  | "setup"
  | "middle-relief"
  | "long-relief"
  | "specialist";

export type GMBullpenAssignment = {
  playerId: number;
  role: GMBullpenRole;
  priority: number;
};

export type GMTeamLineupConfiguration = {
  modelVersion: 1;
  teamId: number;
  season: number;
  updatedDate: string;
  battingLineups: GMBattingLineup[];
  startingRotation: number[];
  bullpen: GMBullpenAssignment[];
  lineupManagement: "automatic" | "manual";
  pitchingManagement: "automatic" | "manual";
};
