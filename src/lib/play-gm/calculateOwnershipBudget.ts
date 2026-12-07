export type HistoricalPayroll = {
  season: number;
  payrollMillions: number;
};

export type OwnershipBudget = {
  historicalBaselineMillions: number;
  targetPayrollMillions: number;
  flexiblePayrollMillions: number;
  exceptionalPayrollMillions: number;
};

const WEIGHTS = [0.05, 0.10, 0.15, 0.30, 0.40];

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateOwnershipBudget(
  history: HistoricalPayroll[]
): OwnershipBudget {
  const sorted = [...history].sort(
    (a, b) => a.season - b.season
  );

  if (
    sorted.length !== 5 ||
    sorted.some(
      (entry, index) =>
        !Number.isInteger(entry.season) ||
        !Number.isFinite(entry.payrollMillions) ||
        entry.payrollMillions <= 0 ||
        (index > 0 &&
          entry.season !== sorted[index - 1].season + 1)
    )
  ) {
    throw new Error(
      "Five consecutive seasons of valid payroll data are required."
    );
  }

  const baseline = sorted.reduce(
    (total, entry, index) =>
      total + entry.payrollMillions * WEIGHTS[index],
    0
  );

  const latest = sorted[4].payrollMillions;

  const target = latest * 0.60 + baseline * 0.40;

  const flexible = target * 1.10;

  const recentPeak = Math.max(
    sorted[3].payrollMillions,
    sorted[4].payrollMillions
  );

  const exceptional = Math.max(
    target * 1.20,
    recentPeak
  );

  return {
    historicalBaselineMillions: round(baseline),
    targetPayrollMillions: round(target),
    flexiblePayrollMillions: round(flexible),
    exceptionalPayrollMillions: round(exceptional),
  };
}
