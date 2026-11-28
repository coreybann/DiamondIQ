export function getCalendarReferenceSeason(date: string): number {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid franchise calendar reference date.");
  }

  return Number(date.slice(0, 4));
}
