export type GMRetainedSalaryObligation = {
  id: string;
  teamId: number;
  playerId: number;
  sourceRecordId: string;
  source: "outright-election" | "release" | "trade";
  season: number;
  createdDate: string;
  annualSalaryMillions: number | null;
  retainedSalaryMillions: number | null;
  payrollIncludedSalaryMillions?: number | null;

  remainingGuaranteedSalaryMillions?: number | null;
  totalRetainedSalaryMillions?: number | null;
  totalForfeitedSalaryMillions?: number | null;
  seasonAllocations?: {
    season: number;
    retainedSalaryMillions: number;
  }[];


  status: "active" | "requires-review" | "resolved";
};
