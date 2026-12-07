export type GMReleaseWaiverStatus =
  | "on-release-waivers"
  | "cleared-release-waivers"
  | "awaiting-player-decision"
  | "claimed"
  | "released";

export type GMReleaseWaiverPlayerDecision =
  | "pending"
  | "accepted"
  | "rejected";

export type GMReleaseWaiverRecord = {
  financialReconciliationPending?: boolean;
  id: string;
  dfaRecordId: string;
  playerId: number;
  originatingTeamId: number;

  status: GMReleaseWaiverStatus;

  waiverStartDate: string;
  waiverDeadline: string;

  claimingTeamId: number | null;
  playerDecision: GMReleaseWaiverPlayerDecision | null;
  playerDecisionDate: string | null;
  playerDecisionOpenedDate?: string;
  playerDecisionDeadline?: string;

  resolvedDate: string | null;
};


export type GMReleaseWaiverClaimStatus =
  | "pending"
  | "selected"
  | "unsuccessful"
  | "accepted"
  | "rejected";

export type GMReleaseWaiverClaim = {
  id: string;
  releaseWaiverRecordId: string;
  playerId: number;

  originatingTeamId: number;
  claimingTeamId: number;

  claimDate: string;
  status: GMReleaseWaiverClaimStatus;
  resolvedDate: string | null;
};
