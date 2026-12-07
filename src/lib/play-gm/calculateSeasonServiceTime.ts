export const MLB_SERVICE_DAYS_PER_YEAR = 172;

export type GMServiceTimeClassification =
  | "unknown"
  | "pre-arbitration"
  | "arbitration-service-threshold"
  | "free-agency-service-threshold";

export type GMSeasonServiceTimeResult = {
  previousServiceDays: number | null;
  creditedServiceDays: number;
  totalServiceDays: number | null;
  serviceYears: number | null;
  remainingServiceDays: number | null;
  classification: GMServiceTimeClassification;
  daysUntilArbitrationThreshold: number | null;
  daysUntilFreeAgencyThreshold: number | null;
};

export function calculateSeasonServiceTime(
  previousServiceDays: number | null,
  eligibleRosterDays: number
): GMSeasonServiceTimeResult {
  if (
    previousServiceDays !== null &&
    (
      !Number.isSafeInteger(previousServiceDays) ||
      previousServiceDays < 0
    )
  ) {
    throw new Error("Invalid previous MLB service time.");
  }

  if (
    !Number.isSafeInteger(eligibleRosterDays) ||
    eligibleRosterDays < 0 ||
    eligibleRosterDays > 366
  ) {
    throw new Error("Invalid eligible roster days.");
  }

  const creditedServiceDays = Math.min(
    eligibleRosterDays,
    MLB_SERVICE_DAYS_PER_YEAR
  );

  if (previousServiceDays === null) {
    return {
      previousServiceDays,
      creditedServiceDays,
      totalServiceDays: null,
      serviceYears: null,
      remainingServiceDays: null,
      classification: "unknown",
      daysUntilArbitrationThreshold: null,
      daysUntilFreeAgencyThreshold: null,
    };
  }

  const totalServiceDays =
    previousServiceDays + creditedServiceDays;

  if (!Number.isSafeInteger(totalServiceDays)) {
    throw new Error("Invalid cumulative MLB service time.");
  }

  const arbitrationThreshold =
    3 * MLB_SERVICE_DAYS_PER_YEAR;

  const freeAgencyThreshold =
    6 * MLB_SERVICE_DAYS_PER_YEAR;

  const classification: GMServiceTimeClassification =
    totalServiceDays >= freeAgencyThreshold
      ? "free-agency-service-threshold"
      : totalServiceDays >= arbitrationThreshold
        ? "arbitration-service-threshold"
        : "pre-arbitration";

  return {
    previousServiceDays,
    creditedServiceDays,
    totalServiceDays,
    serviceYears: Math.floor(
      totalServiceDays / MLB_SERVICE_DAYS_PER_YEAR
    ),
    remainingServiceDays:
      totalServiceDays % MLB_SERVICE_DAYS_PER_YEAR,
    classification,
    daysUntilArbitrationThreshold: Math.max(
      0,
      arbitrationThreshold - totalServiceDays
    ),
    daysUntilFreeAgencyThreshold: Math.max(
      0,
      freeAgencyThreshold - totalServiceDays
    ),
  };
}

export function countEligibleServiceDates(
  dates: readonly string[],
  regularSeasonStart: string,
  regularSeasonEnd: string
): number {
  function validDate(value: string): boolean {
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
      return false;
    }

    const parsed = new Date(
      `${value}T00:00:00.000Z`
    );

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(regularSeasonStart) ||
    !validDate(regularSeasonEnd) ||
    regularSeasonStart > regularSeasonEnd ||
    regularSeasonStart.slice(0, 4) !==
      regularSeasonEnd.slice(0, 4)
  ) {
    throw new Error("Invalid MLB service-time calendar.");
  }

  const uniqueDates = new Set<string>();

  for (const date of dates) {
    if (!validDate(date)) {
      throw new Error("Invalid service-time observation date.");
    }

    if (
      date >= regularSeasonStart &&
      date <= regularSeasonEnd
    ) {
      uniqueDates.add(date);
    }
  }

  return uniqueDates.size;
}
