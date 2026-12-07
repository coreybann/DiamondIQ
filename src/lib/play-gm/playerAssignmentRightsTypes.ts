export type GMPlayerAssignmentRights = {
  majorLeagueServiceDays: number | null;
  previousCareerOutrights: number | null;
  priorSeasonSuperTwo: boolean | null;
  deferredOutrightElection?: {
    dfaRecordId: string;
    teamId: number;
    assignmentDate: string;
    status: "pending" | "exercised" | "cancelled" | "expired";
  };
};

export type GMOutrightAssignmentRights = {
  serviceTimeKnown: boolean;
  outrightHistoryKnown: boolean;
  superTwoStatusKnown: boolean;

  requiresConsent: boolean | null;
  canElectFreeAgency: boolean | null;

  canAssignWithoutConsentOrElection: boolean;
  requiresReview: boolean;
};
