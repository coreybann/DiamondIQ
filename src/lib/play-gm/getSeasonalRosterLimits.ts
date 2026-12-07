export function getSeasonalRosterLimits(
  currentDate: string,
  openingDay: string,
  regularSeasonEnd: string
) {
  for (const date of [
    currentDate,
    openingDay,
    regularSeasonEnd,
  ]) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    ) {
      throw new Error("Invalid roster calendar date.");
    }
  }

  if (regularSeasonEnd < openingDay) {
    throw new Error("Invalid regular season calendar.");
  }

  const inRegularSeason =
    currentDate >= openingDay &&
    currentDate <= regularSeasonEnd;

  const septemberExpansion =
    inRegularSeason &&
    currentDate >= `${openingDay.slice(0, 4)}-09-01`;

  return {
    inRegularSeason,
    septemberExpansion,
    fortyManLimit: 40,
    activeRosterLimit: septemberExpansion ? 28 : 26,
    pitcherLimit: septemberExpansion ? 14 : 13,
    activeRosterMinimum: inRegularSeason
      ? septemberExpansion ? 28 : 25
      : null,
    enforceRegularSeasonLimits: inRegularSeason,
  };
}
