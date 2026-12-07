export type GMDraftStatus =
  | "scheduled"
  | "scouting"
  | "in-progress"
  | "signing-period"
  | "completed";

export type GMAmateurBackground =
  | "high-school"
  | "junior-college"
  | "four-year-college";

export type GMAmateurProspectStatus =
  | "available"
  | "drafted"
  | "signed"
  | "unsigned"
  | "withdrawn";

export type GMAmateurProspect = {
  id: string;
  draftSeason: number;
  name: string;
  age: number;
  position: string;
  bats: "L" | "R" | "S";
  throws: "L" | "R";
  background: GMAmateurBackground;
  currentTalent: number | null;
  potentialTalent: number | null;
  status: GMAmateurProspectStatus;
  draftedByTeamId: number | null;
  signedPlayerId: number | null;
};

export type GMAmateurScoutingReport = {
  prospectId: string;
  teamId: number;
  evaluatedDate: string;
  currentTalentEstimate: number | null;
  potentialTalentEstimate: number | null;
  confidence: number;
  observationCount?: number;
  scoutingQuality?: number;
  notes: string[];
};

export type GMDraftPickStatus =
  | "pending"
  | "selected"
  | "forfeited"
  | "passed";

export type GMDraftPick = {
  id: string;
  season: number;
  round: number;
  overallPick: number;
  originalTeamId: number;
  selectingTeamId: number;
  slotValueMillions: number | null;
  status: GMDraftPickStatus;
  prospectId: string | null;
  selectionDate: string | null;
};

export type GMDraftSigningStatus =
  | "pending"
  | "negotiating"
  | "signed"
  | "unsigned";

export type GMDraftSigningRecord = {
  prospectId: string;
  pickId: string;
  teamId: number;
  status: GMDraftSigningStatus;
  signingBonusMillions: number | null;
  bonusDemandMillions?: number;
  latestOfferMillions?: number;
  negotiationAttempts?: number;
  lastNegotiationDate?: string;
  negotiationDecision?: "accepted" | "countered" | "rejected";
  signedDate: string | null;
  playerId: number | null;
};

export type GMDraftBonusPool = {
  teamId: number;
  allocatedMillions: number | null;
  committedMillions: number;
  spentMillions: number;
};

export type GMAmateurDraftState = {
  modelVersion: 1;
  season: number;
  initializedDate: string;
  status: GMDraftStatus;
  draftStartDate: string | null;
  draftEndDate: string | null;
  signingDeadline: string | null;
  prospects: GMAmateurProspect[];
  scoutingReports: GMAmateurScoutingReport[];
  scoutingResources?: GMAmateurScoutingResource[];
  picks: GMDraftPick[];
  draftOrderSource?: "official" | "simulated";
  lotteryWinningTeamIds?: number[];
  signings: GMDraftSigningRecord[];
  bonusPools: GMDraftBonusPool[];
  bonusPoolSource?: "official" | "simulated";
};


export type GMAmateurScoutingResource = {
  teamId: number;
  date: string;
  dailyCapacity: number;
  observationsUsed: number;
  seasonObservations: number;
};
