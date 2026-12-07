import fallbackData from "./deployable-data/recovered-contracts-2027.json";

type RecoveredSalaryRecord = {
  playerId: number;
  playerName: string;
  team: string;
  officiallyConfirmed: boolean;
  season: number;
  eligibleFrom: string;
  annualPayrollCandidateMillions: number;
  salaryBasis: string;
  source: string;
};

const recoveredData: {
  season: number;
  records: RecoveredSalaryRecord[];
} = fallbackData;

export type RecoveredSalaryBasis =
  | "base_salary"
  | "single_year_guarantee"
  | "contract_aav";

export type RecoveredSalary = {
  salaryMillions: number;
  salaryType: "projected";
  contractStatus: string;
  salaryBasis: RecoveredSalaryBasis;
  source: string;
};

const teamAliases: Record<string, string> = {
  ARI: "AZ",
  CHW: "CWS",
  KCR: "KC",
  SDP: "SD",
  SFG: "SF",
  TBR: "TB",
  WSN: "WSH",
  OAK: "ATH",
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function getRecoveredSalary(
  playerId: number,
  playerName: string,
  teamName: string,
  season: number,
  referenceDate: string,
  dataset: typeof recoveredData = recoveredData
): RecoveredSalary | null {
  if (season !== dataset.season) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    return null;
  }

  const parsedDate = new Date(referenceDate);

  if (
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== referenceDate
  ) {
    return null;
  }

  const record = dataset.records.find(
    (entry) =>
      entry.playerId === playerId &&
      normalize(entry.playerName) === normalize(playerName) &&
      normalize(entry.team) === normalize(teamName) &&
      entry.officiallyConfirmed === true &&
      entry.season === season &&
      entry.eligibleFrom <= referenceDate
  );

  if (!record) return null;

  const amount = record.annualPayrollCandidateMillions;

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const basis = record.salaryBasis as RecoveredSalaryBasis;

  const labels: Record<RecoveredSalaryBasis, string> = {
    base_salary: "Provisional recovered base salary",
    single_year_guarantee: "Single-year contract estimate",
    contract_aav: "Contract AAV estimate",
  };

  if (!Object.prototype.hasOwnProperty.call(labels, basis)) {
    return null;
  }

  return {
    salaryMillions: amount,
    salaryType: "projected",
    contractStatus: labels[basis],
    salaryBasis: basis,
    source: record.source,
  };
}
