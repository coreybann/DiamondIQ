export type GMRuleFiveDraftStatus =
  | "scheduled"
  | "protection-period"
  | "ready"
  | "in-progress"
  | "completed";

export type GMRuleFiveProfessionalService = {
  playerId: number;
  firstProfessionalSigningDate: string | null;
  ageAtFirstProfessionalSigning: number | null;
  completedProfessionalSeasons: number | null;
  source: "sourced" | "simulated" | "unknown";
};

export type GMRuleFiveEligibilityRecord = {
  playerId: number;
  organizationId: number;
  eligible: boolean;
  protected: boolean;
  requiredProfessionalSeasons: number | null;
  completedProfessionalSeasons: number | null;
  reason: string;
};

export type GMRuleFiveDraftPick = {
  id: string;
  selectionNumber: number;
  teamId: number;
  status: "pending" | "selected" | "passed";
  playerId: number | null;
  originalOrganizationId: number | null;
  selectionDate: string | null;
};

export type GMRuleFiveRosterObligationStatus =
  | "active"
  | "waivers"
  | "return-pending"
  | "returned"
  | "fulfilled"
  | "rights-acquired";

export type GMRuleFiveRosterObligation = {
  id: string;
  playerId: number;
  draftSeason: number;
  requiredRosterSeason: number;
  originalOrganizationId: number;
  selectingOrganizationId: number;
  currentOrganizationId: number;
  selectionDate: string;
  selectionFeeMillions: number;
  returnFeeMillions: number;
  requiredActiveRosterDays: number;
  accumulatedActiveRosterDays: number;
  accumulatedInjuredListDays: number;
  lastProcessedDate: string | null;
  status: GMRuleFiveRosterObligationStatus;
  resolvedDate: string | null;
};

export type GMRuleFiveDraftState = {
  modelVersion: 1;
  season: number;
  initializedDate: string;
  protectionDeadline: string;
  draftDate: string;
  status: GMRuleFiveDraftStatus;
  eligibilityRecords: GMRuleFiveEligibilityRecord[];
  picks: GMRuleFiveDraftPick[];
  currentSelectionNumber: number | null;
  completedDate: string | null;
};

export type GMRuleFiveDraftHistory = {
  modelVersion: 1;
  completedDrafts: GMRuleFiveDraftState[];
};

export const GM_RULE_FIVE_DRAFT_RULES = {
  youngerSigningAgeMaximum: 18,
  youngerSigningRequiredSeasons: 5,
  olderSigningRequiredSeasons: 4,
  selectionFeeMillions: 0.1,
  returnFeeMillions: 0.05,
  minimumActiveRosterDays: 90,
  maximumFortyManRosterSize: 40,
} as const;
