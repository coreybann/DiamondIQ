export type GMContractExtensionOfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "countered"
  | "withdrawn"
  | "expired";

export type GMContractExtensionOffer = {
  id: string;
  modelVersion: 1;
  playerId: number;
  teamId: number;
  offeredDate: string;
  startSeason: number;
  years: number;
  annualSalaryMillions: number;
  status: GMContractExtensionOfferStatus;
  decisionDate: string | null;
  activatedSeason?: number;
  counteroffer?: {
    years: number;
    annualSalaryMillions: number;
  };
};

export type GMContractExtensionEligibility = {
  eligible: boolean;
  reason: string | null;
};
