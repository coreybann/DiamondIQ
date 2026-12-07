export const VOLUNTARY_REPORTING_LEAD_DAYS = 43;

export function calculateVoluntaryReportingDate(
  championshipSeasonStart: string
): string {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(championshipSeasonStart) ||
    !Number.isFinite(Date.parse(championshipSeasonStart)) ||
    new Date(championshipSeasonStart)
      .toISOString().slice(0, 10) !== championshipSeasonStart
  ) {
    throw new Error("Invalid championship season start date.");
  }

  const date = new Date(
    `${championshipSeasonStart}T00:00:00Z`
  );

  date.setUTCDate(
    date.getUTCDate() - VOLUNTARY_REPORTING_LEAD_DAYS
  );

  return date.toISOString().slice(0, 10);
}
