export const DFA_RESOLUTION_DAYS = 7;

export function calculateDFADeadline(
  designationDate: string
): string {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(designationDate) ||
    !Number.isFinite(Date.parse(designationDate)) ||
    new Date(designationDate)
      .toISOString().slice(0, 10) !== designationDate
  ) {
    throw new Error("Invalid designation date.");
  }

  const date = new Date(
    `${designationDate}T00:00:00Z`
  );

  let countedDays = 0;

  while (countedDays < DFA_RESOLUTION_DAYS) {
    date.setUTCDate(date.getUTCDate() + 1);

    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();

    const holidayExclusion =
      (month === 12 && day >= 25) ||
      (month === 1 && day === 1);

    if (!holidayExclusion) {
      countedDays++;
    }
  }

  return date.toISOString().slice(0, 10);
}
