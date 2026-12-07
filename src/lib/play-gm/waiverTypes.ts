export type GMWaiverClaimStatus =
  | "pending"
  | "awarded"
  | "unsuccessful"
  | "withdrawn"
  | "invalidated";

export type GMWaiverClaim = {
  id: string;
  dfaRecordId: string;
  playerId: number;
  originatingTeamId: number;
  claimingTeamId: number;
  submittedDate: string;
  status: GMWaiverClaimStatus;
  resolvedDate: string | null;
  resolutionReason: string | null;
};
