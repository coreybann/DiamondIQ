import type { ReleaseWaiverAcquisitionAuthorization } from "./authorizeReleaseWaiverAcquisition";

export type GMReleaseWaiverAcquisitionAccounting = {
  id: string;
  releaseRecordId: string;
  dfaRecordId: string;
  winningClaimId: string;
  playerId: number;
  originatingTeamId: number;
  acquiringTeamId: number;
  season: number;
  acquisitionDate: string;

  annualSalaryMillions: number;
  remainingContractSalaryMillions: number;
  currentSeasonSalaryTransferMillions: number;

  originatingPayrollBeforeMillions: number;
  originatingPayrollAfterMillions: number;
  acquiringPayrollBeforeMillions: number;
  acquiringPayrollAfterMillions: number;

  waiverFeeMillions: number;
  waiverFeeSettlementStatus: "pending" | "settled";
  waiverFeeSettlementDate?: string;
  waiverFeePayingTeamId?: number;
  waiverFeeReceivingTeamId?: number;

  authorization: ReleaseWaiverAcquisitionAuthorization;
};
