export type GMArbitrationStatus =
  | "tendered"
  | "non-tender-pending"
  | "non-tendered"
  | "negotiating"
  | "hearing-pending"
  | "settled"
  | "hearing-resolved";

export type GMArbitrationRecord = {
  id: string;
  playerId: number;
  teamId: number;
  season: number;
  decisionDate: string;
  status: GMArbitrationStatus;
  previousSalaryMillions: number | null;
  projectedSalaryMillions: number | null;
  teamOfferMillions: number | null;
  playerRequestMillions: number | null;
  agreedSalaryMillions: number | null;
  resolutionDate: string | null;
};
