const MILLISECONDS_PER_DAY = 86_400_000;

function parseCalendarDate(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Invalid calendar date: ${value}`);
  }

  const timestamp = Date.parse(
    `${value}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`Invalid calendar date: ${value}`);
  }

  return timestamp;
}

export function calculateNegotiationElapsedDays(
  negotiationStartDate: string,
  currentDate: string
): number {
  const start = parseCalendarDate(
    negotiationStartDate
  );

  const current = parseCalendarDate(
    currentDate
  );

  if (current < start) {
    throw new Error(
      "Current franchise date precedes negotiation start."
    );
  }

  return (
    (current - start) / MILLISECONDS_PER_DAY
  );
}
