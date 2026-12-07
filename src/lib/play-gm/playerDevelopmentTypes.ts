export type GMDevelopmentRole =
  | "hitter"
  | "pitcher";

export type GMDevelopmentStage =
  | "prospect"
  | "developing"
  | "prime"
  | "declining";

export type GMDevelopmentEventType =
  | "progression"
  | "regression"
  | "breakout"
  | "aging"
  | "injury-impact";

export type GMDevelopmentRatingSource =
  | "observed"
  | "projected"
  | "simulated"
  | "unknown";

export type GMPlayerDevelopmentRecord = {
  playerId: number;
  role: GMDevelopmentRole;
  stage: GMDevelopmentStage | null;
  baselineTalent: number | null;
  currentTalent: number | null;
  potentialTalent: number | null;
  ratingSource: GMDevelopmentRatingSource;
  initializedSeason: number;
  lastProcessedDate: string | null;
  careerPeakTalent: number | null;
  processedInjuryIds?: string[];
};

export type GMPlayerDevelopmentEvent = {
  id: string;
  playerId: number;
  season: number;
  date: string;
  type: GMDevelopmentEventType;
  previousTalent: number;
  updatedTalent: number;
  description: string;
};

export type GMPlayerDevelopmentState = {
  modelVersion: 1;
  initializedDate: string;
  lastProcessedDate: string | null;
  records: GMPlayerDevelopmentRecord[];
  events: GMPlayerDevelopmentEvent[];
};
