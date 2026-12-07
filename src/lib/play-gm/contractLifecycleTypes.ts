export type GMContractTerms = {
  startSeason: number;
  endSeason: number;
  guaranteedYears: number;
  annualSalaryMillions: number;
  signedDate: string;
  source: "simulated-contract" | "sourced";
};
