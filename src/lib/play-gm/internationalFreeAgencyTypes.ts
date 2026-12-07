export type GMInternationalSigningPeriodStatus =
  | "scheduled"
  | "open"
  | "completed";

export type GMInternationalProspectStatus =
  | "available"
  | "signed"
  | "unsigned";

export type GMInternationalProspect = {
  id: number;
  name: string;
  country: string;
  birthDate: string;
  position: string;
  bats: "L" | "R" | "S";
  throws: "L" | "R";
  signingYear: number;
  overallPotential: number;
  currentAbility: number;
  expectedBonusMillions: number;
  status: GMInternationalProspectStatus;
  signingOrganizationId: number | null;
};

export type GMInternationalScoutingReport = {
  prospectId: number;
  teamId: number;
  scoutingDate: string;
  estimatedPotential: number;
  estimatedCurrentAbility: number;
  confidence: number;
  scoutingLevel: number;
};

export type GMInternationalScoutingResources = {
  teamId: number;
  totalPoints: number;
  usedPoints: number;
  discoveredProspectIds: number[];
};

export type GMInternationalBonusPool = {
  teamId: number;
  initialPoolMillions: number;
  acquiredPoolMillions: number;
  transferredPoolMillions: number;
  committedBonusMillions: number;
  spentBonusMillions: number;
  source: "official" | "simulated";
};

export type GMInternationalOfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn"
  | "expired";

export type GMInternationalSigningOffer = {
  id: string;
  prospectId: number;
  teamId: number;
  offeredDate: string;
  bonusMillions: number;
  status: GMInternationalOfferStatus;
  decisionDate: string | null;
};

export type GMInternationalSigning = {
  id: string;
  prospectId: number;
  playerId: number;
  teamId: number;
  offerId: string;
  signingDate: string;
  bonusMillions: number;
};

export type GMInternationalFreeAgencyState = {
  modelVersion: 1;
  signingYear: number;
  initializedDate: string;
  signingPeriodStart: string;
  signingPeriodEnd: string;
  status: GMInternationalSigningPeriodStatus;
  prospects: GMInternationalProspect[];
  scoutingReports: GMInternationalScoutingReport[];
  scoutingResources: GMInternationalScoutingResources[];
  bonusPools: GMInternationalBonusPool[];
  offers: GMInternationalSigningOffer[];
  signings: GMInternationalSigning[];
  completedDate: string | null;
};

export type GMInternationalFreeAgencyHistory = {
  modelVersion: 1;
  completedPeriods: GMInternationalFreeAgencyState[];
};

export const GM_INTERNATIONAL_FREE_AGENCY_RULES = {
  minimumSigningAge: 16,
  maximumScoutingGrade: 80,
  minimumScoutingGrade: 20,
  minimumScoutingConfidence: 0,
  maximumScoutingConfidence: 100,
  exemptBonusMaximumMillions: 0.01,
} as const;
