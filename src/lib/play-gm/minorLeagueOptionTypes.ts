export type GMMinorLeagueOptionState = {
  remainingOptionYears: number | null;
  season: number;
  optionUsedThisSeason: boolean;
  optionalAssignmentsThisSeason: number;
  optionalAssignmentDaysThisSeason: number;
  lastOptionalAssignmentDate: string | null;
  lastRecallDate: string | null;
  lastAccountedAssignmentDate?: string;
  source: "verified" | "sourced" | "simulated" | "unknown";
};
