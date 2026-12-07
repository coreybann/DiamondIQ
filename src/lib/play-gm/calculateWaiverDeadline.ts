export const WAIVER_CLAIM_DAYS = 2;

function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid waiver start date.");
  }

  return date;
}

export function isOffseasonWaiverDate(value: string): boolean {
  const month = parseDate(value).getUTCMonth();

  return month >= 10 || month <= 1;
}

export function isWaiverBusinessDay(value: string): boolean {
  const date = parseDate(value);
  const weekday = date.getUTCDay();
  const monthDay = value.slice(5);

  return (
    weekday !== 0 &&
    weekday !== 6 &&
    monthDay !== "12-25" &&
    monthDay !== "01-01"
  );
}

export function calculateWaiverDeadline(
  waiverStartDate: string,
  offseason: boolean = isOffseasonWaiverDate(waiverStartDate)
): string {
  const date = parseDate(waiverStartDate);

  let remaining = WAIVER_CLAIM_DAYS;

  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);

    const value = date.toISOString().slice(0, 10);

    if (!offseason || isWaiverBusinessDay(value)) {
      remaining--;
    }
  }

  return date.toISOString().slice(0, 10);
}
