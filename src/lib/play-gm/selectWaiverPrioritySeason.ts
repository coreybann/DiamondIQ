export const WAIVER_PRIORITY_TRANSITION_DAYS = 30;

function parseDate(
  value: string,
  errorMessage: string
): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(errorMessage);
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(errorMessage);
  }

  return date;
}

export function selectWaiverPrioritySeason(
  currentDate: string,
  currentSeason: number,
  regularSeasonOpeningDate: string
) {
  const date = parseDate(
    currentDate,
    "Invalid waiver priority date."
  );

  if (
    !Number.isInteger(currentSeason) ||
    currentSeason < 1877 ||
    currentSeason > 9999
  ) {
    throw new Error("Invalid waiver priority season.");
  }

  const calendarYear = date.getUTCFullYear();

  if (
    calendarYear !== currentSeason &&
    calendarYear !== currentSeason - 1
  ) {
    throw new Error(
      "Waiver priority date does not match franchise season."
    );
  }

  const openingDate = parseDate(
    regularSeasonOpeningDate,
    "Invalid regular season opening date."
  );

  if (
    openingDate.getUTCFullYear() !== currentSeason
  ) {
    throw new Error(
      "Opening date does not match franchise season."
    );
  }

  const transition = new Date(
    openingDate.getTime()
  );

  transition.setUTCDate(
    transition.getUTCDate() +
    WAIVER_PRIORITY_TRANSITION_DAYS
  );

  const transitionDate =
    transition.toISOString().slice(0, 10);

  const useCurrentSeason =
    currentDate >= transitionDate;

  return {
    currentDate,
    currentSeason,
    regularSeasonOpeningDate,
    transitionDate,
    referenceSeason: useCurrentSeason
      ? currentSeason
      : currentSeason - 1,
    referencePeriod: useCurrentSeason
      ? "current-season" as const
      : "previous-season" as const,
    tiebreakerSeason: useCurrentSeason
      ? currentSeason - 1
      : currentSeason - 2,
  };
}
