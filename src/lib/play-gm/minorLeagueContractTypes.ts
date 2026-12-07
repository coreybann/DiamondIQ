export type GMMinorLeagueContract = {
  modelVersion: 1;
  teamId: number;
  signedDate: string;
  startSeason: number;
  endSeason: number;
  minorLeagueSalaryMillions: number;
  majorLeagueSalaryMillions: number;
  nonRosterInvitation: boolean;
  status: "active" | "selected" | "expired" | "released";
};

export type GMMinorLeagueContractOffer = {
  playerId: number;
  teamId: number;
  minorLeagueSalaryMillions: number;
  majorLeagueSalaryMillions: number;
  nonRosterInvitation: boolean;
};

export type GMMinorLeagueContractEligibility = {
  eligible: boolean;
  reason: string | null;
};
