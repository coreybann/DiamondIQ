import type { GMContractOptionType } from "./contractOptionTypes";

export type GMContractOfferOption = {
  optionType: Exclude<GMContractOptionType, "opt-out">;
  optionSalaryMillions: number;
};

export type GMContractOfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn";

export type GMContractOffer = {
  id: string;

  playerId: number;
  teamId: number;

  years: number;
  annualSalaryMillions: number;
  totalValueMillions: number;

  option?: GMContractOfferOption;

  status: GMContractOfferStatus;

  createdDate: string;
  lastRevisedDate?: string;
  resolvedDate: string | null;
};
