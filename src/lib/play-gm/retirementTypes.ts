import type {
  GMPlayer,
} from "./universeTypes";

export type GMRetirementRecord = {
  playerId: number;
  season: number;
  retirementDate: string;
  finalAge: number;
  probability: number;
  playerSnapshot: GMPlayer;
};

export type GMRetirementHistory = {
  modelVersion: 1;
  lastProcessedSeason: number;
  records: GMRetirementRecord[];
};
