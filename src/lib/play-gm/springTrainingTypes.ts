export type GMSpringTrainingRosterStatus =
  | "invited"
  | "in-camp"
  | "reassigned"
  | "optioned"
  | "opening-day-roster";

export type GMSpringTrainingInvitationType =
  | "forty-man"
  | "non-roster";

export type GMSpringTrainingRosterEntry = {
  playerId: number;
  teamId: number;
  invitationType: GMSpringTrainingInvitationType;
  status: GMSpringTrainingRosterStatus;
  invitationDate: string;
  decisionDate: string | null;
};

export type GMSpringTrainingTeamCamp = {
  teamId: number;
  roster: GMSpringTrainingRosterEntry[];
  openingDayRosterFinalized: boolean;
};

export type GMSpringTrainingState = {
  season: number;
  startDate: string;
  endDate: string;
  status: "scheduled" | "active" | "completed";
  camps: GMSpringTrainingTeamCamp[];
};
