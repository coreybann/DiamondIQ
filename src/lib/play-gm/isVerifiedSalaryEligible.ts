export type VerifiedSalaryTimeline = {
  season: number;
  signing_date: string;
  source_date: string;
  salary_basis: string;
};

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function isVerifiedSalaryEligible(
  record: VerifiedSalaryTimeline,
  season: number,
  referenceDate: string
): boolean {
  return (
    record.season === season &&
    record.salary_basis === "base_salary" &&
    validDate(referenceDate) &&
    validDate(record.signing_date) &&
    validDate(record.source_date) &&
    record.signing_date <= referenceDate &&
    record.source_date <= referenceDate
  );
}
