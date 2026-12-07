export function selectWaiverReportingPeriod(
  currentDate: string,
  reportingDates: readonly string[]
): string {
  function validateDate(value: string): void {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    ) {
      throw new Error("Invalid spring training reporting date.");
    }
  }

  validateDate(currentDate);

  const years = new Set<number>();

  for (const date of reportingDates) {
    validateDate(date);

    const year = Number(date.slice(0, 4));

    if (years.has(year)) {
      throw new Error(
        "Multiple reporting dates for the same season."
      );
    }

    years.add(year);
  }

  const applicableDates = reportingDates
    .filter(date => date <= currentDate)
    .sort((a, b) => b.localeCompare(a));

  const latest = applicableDates[0];

  if (!latest) {
    throw new Error(
      "No applicable spring training reporting date."
    );
  }

  const currentYear = Number(currentDate.slice(0, 4));
  const reportingYear = Number(latest.slice(0, 4));

  if (reportingYear < currentYear - 1) {
    throw new Error(
      "Spring training reporting calendar is outdated."
    );
  }

  if (!years.has(currentYear)) {
    throw new Error(
      "Current season reporting date is missing."
    );
  }

  return latest;
}
