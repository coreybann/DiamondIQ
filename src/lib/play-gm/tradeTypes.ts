export type GMTradeProposal = {
  teamAId: number;
  teamBId: number;
  teamAPlayerIds: number[];
  teamBPlayerIds: number[];
};

export type GMTradeEligibility = {
  eligible: boolean;
  reasons: string[];
  teamAFortyManAfter: number | null;
  teamBFortyManAfter: number | null;
};

export type GMTradeNegotiation = {
  id: string;
  humanTeamId: number;
  aiTeamId: number;
  createdDate: string;
  updatedDate: string;
  status:
    | "counteroffer"
    | "accepted"
    | "rejected"
    | "withdrawn"
    | "completed";
  originalProposal: GMTradeProposal;
  currentProposal: GMTradeProposal;
  reason: string;
  completedTransactionId?: string;
};
