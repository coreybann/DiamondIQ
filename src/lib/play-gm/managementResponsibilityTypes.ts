export const GM_MANAGEMENT_RESPONSIBILITIES = [
  "rosterManagement",
  "lineupManagement",
  "pitchingManagement",
  "amateurScouting",
  "amateurDraft",
  "internationalScouting",
  "internationalSignings",
  "freeAgentSignings",
  "minorLeagueSignings",
  "contractManagement",
  "contractExtensions",
] as const;

export type GMManagementResponsibility =
  typeof GM_MANAGEMENT_RESPONSIBILITIES[number];

export type GMManagementControl =
  | "manual"
  | "automatic";

export type GMManagementAssignments = Record<
  GMManagementResponsibility,
  GMManagementControl
>;

export type GMManagementResponsibilitySettings = {
  modelVersion: 1;
  humanTeamId: number;
  updatedDate: string;
  assignments: GMManagementAssignments;
};

export const GM_MANAGEMENT_RESPONSIBILITY_LABELS: Record<
  GMManagementResponsibility,
  string
> = {
  rosterManagement: "Roster Management",
  lineupManagement: "Lineup Management",
  pitchingManagement: "Pitching Management",
  amateurScouting: "Amateur Scouting",
  amateurDraft: "Amateur Draft",
  internationalScouting: "International Scouting",
  internationalSignings: "International Signings",
  freeAgentSignings: "Major League Free Agency",
  minorLeagueSignings: "Minor League Free Agency",
  contractManagement: "Contract Management",
  contractExtensions: "Contract Extensions",
};

export const GM_DEFAULT_MANAGEMENT_ASSIGNMENTS:
  Readonly<GMManagementAssignments> = Object.freeze({
    rosterManagement: "manual",
    lineupManagement: "manual",
    pitchingManagement: "manual",
    amateurScouting: "manual",
    amateurDraft: "manual",
    internationalScouting: "manual",
    internationalSignings: "manual",
    freeAgentSignings: "manual",
    minorLeagueSignings: "manual",
    contractManagement: "manual",
    contractExtensions: "manual",
  });
