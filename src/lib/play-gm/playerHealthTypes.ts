export type GMInjurySeverity =
  | "minor"
  | "moderate"
  | "severe"
  | "season-ending";

export type GMInjuryCategory =
  | "muscle"
  | "joint"
  | "ligament"
  | "tendon"
  | "bone"
  | "concussion"
  | "illness"
  | "other";

export type GMInjuryStatus =
  | "active"
  | "recovering"
  | "recovered";

export type GMInjuredListType =
  | "7-day"
  | "10-day"
  | "15-day"
  | "60-day";

export type GMPlayerInjury = {
  id: string;
  playerId: number;
  teamIdAtInjury: number;
  injuryName: string;
  category: GMInjuryCategory;
  severity: GMInjurySeverity;
  injuryDate: string;
  estimatedRecoveryDate: string;
  actualRecoveryDate: string | null;
  status: GMInjuryStatus;
  source: "simulated" | "sourced";
};

export type GMInjuredListRecord = {
  id: string;
  playerId: number;
  teamId: number;
  injuryId: string;
  listType: GMInjuredListType;
  placementDate: string;
  earliestReinstatementDate: string;
  reinstatementDate: string | null;
  status: "active" | "reinstated";
};

export type GMPlayerFatigue = {
  playerId: number;
  fatigue: number;
  consecutiveGamesPlayed: number;
  consecutiveDaysRested: number;
  lastGameDate: string | null;
  lastRecoveryDate: string | null;
  recentPlateAppearances: number;
  recentPitchingOuts: number;
  recentBattersFaced: number;
};

export type GMPlayerHealthState = {
  processedGameIds?: string[];
  modelVersion: 1;
  initializedDate: string;
  lastProcessedDate: string | null;
  injuries: GMPlayerInjury[];
  injuredListRecords: GMInjuredListRecord[];
  fatigue: GMPlayerFatigue[];
};
