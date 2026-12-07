export type GMTradeCalendar = {
  tradesAllowed: boolean;
  tradeDeadline: string;
  offseasonOpeningDate: string;
  reason: string | null;
};

export function evaluateTradeCalendar(
  currentDate: string,
  season: number,
  tradeDeadline = `${season}-07-31`,
  offseasonOpeningDate = `${season}-11-05`
): GMTradeCalendar {
  function validDate(value: string): boolean {
    const date = new Date(value + "T00:00:00Z");

    return (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }

  if (
    !Number.isInteger(season) ||
    !validDate(currentDate) ||
    !validDate(tradeDeadline) ||
    !validDate(offseasonOpeningDate) ||
    !tradeDeadline.startsWith(`${season}-`) ||
    !offseasonOpeningDate.startsWith(`${season}-`) ||
    offseasonOpeningDate <= tradeDeadline
  ) {
    throw new Error("Invalid trade calendar.");
  }

  const year = Number(currentDate.slice(0, 4));

  if (year !== season && year !== season - 1) {
    throw new Error("Trade date is outside the franchise season.");
  }

  const tradesAllowed =
    currentDate <= tradeDeadline ||
    currentDate >= offseasonOpeningDate;

  return {
    tradesAllowed,
    tradeDeadline,
    offseasonOpeningDate,
    reason: tradesAllowed
      ? null
      : "Trades are closed until the offseason.",
  };
}
