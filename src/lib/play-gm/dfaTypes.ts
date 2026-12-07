export type GMDFAStatus =
  | "pending"
  | "on-waivers"
  | "on-release-waivers"
  | "cleared-waivers"
  | "claimed"
  | "outrighted"
  | "released"
  | "traded";

export type GMDFARecord = {
  id: string;
  playerId: number;
  teamId: number;

  designationDate: string;
  resolutionDeadline: string;

  status: GMDFAStatus;

  waiverStartDate: string | null;
  waiverDeadline: string | null;

  resolvedDate: string | null;
  acquiringTeamId: number | null;

  salaryMillionsAtDesignation: number | null;
};
