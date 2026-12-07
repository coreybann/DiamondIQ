import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonRound,
} from "./postseasonTypes";

import {
  schedulePostseasonRound,
} from "./schedulePostseasonSeries";

export const POSTSEASON_ROUND_ORDER:
  readonly GMPostseasonRound[] = [
    "wild-card",
    "division-series",
    "championship-series",
    "world-series",
  ];

export function getNextPostseasonRound(
  round: GMPostseasonRound
): GMPostseasonRound | null {
  const index =
    POSTSEASON_ROUND_ORDER.indexOf(round);

  if (index < 0) {
    throw new Error("Unknown postseason round.");
  }

  return POSTSEASON_ROUND_ORDER[index + 1] ?? null;
}

export function addPostseasonCalendarDays(
  date: string,
  days: number
): string {
  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date ||
    !Number.isSafeInteger(days) ||
    days < 0
  ) {
    throw new Error("Invalid postseason calendar input.");
  }

  return new Date(
    timestamp + days * 86400000
  ).toISOString().slice(0, 10);
}

export function getPostseasonRoundStartDate(
  universe: GMUniverse,
  round: GMPostseasonRound
): string {
  const postseason = universe.postseason;
  const simulation = universe.gameSimulation;

  if (
    !postseason ||
    !simulation ||
    postseason.season !== universe.season ||
    simulation.season !== universe.season ||
    postseason.status !== "in-progress" ||
    postseason.currentRound !== round
  ) {
    throw new Error("Current postseason round required.");
  }

  const index =
    POSTSEASON_ROUND_ORDER.indexOf(round);

  if (index < 0) {
    throw new Error("Unknown postseason round.");
  }

  const currentSeries = postseason.series.filter(
    item => item.round === round
  );

  const expectedCount =
    round === "world-series"
      ? 1
      : round === "championship-series"
        ? 2
        : 4;

  if (currentSeries.length !== expectedCount) {
    throw new Error("Incomplete current postseason round.");
  }

  if (
    currentSeries.every(
      item => item.startDate !== null
    )
  ) {
    const dates = new Set(
      currentSeries.map(item => item.startDate!)
    );

    if (dates.size !== 1) {
      throw new Error("Conflicting round start dates.");
    }

    const date = currentSeries[0].startDate!;

    addPostseasonCalendarDays(date, 0);

    return date;
  }

  if (
    currentSeries.some(
      item => item.startDate !== null
    )
  ) {
    throw new Error("Partially scheduled postseason round.");
  }

  let latestCompletion: string;

  if (round === "wild-card") {
    const games = simulation.games.filter(
      game => game.gameType === "regular-season"
    );

    if (
      games.length !== 2430 ||
      games.some(
        game =>
          game.status !== "completed" ||
          game.result === null
      )
    ) {
      throw new Error("Regular season is incomplete.");
    }

    latestCompletion = games
      .map(game => game.result!.completedDate)
      .sort()
      .at(-1)!;
  } else {
    const previousRound =
      POSTSEASON_ROUND_ORDER[index - 1];

    const previousSeries = postseason.series.filter(
      item => item.round === previousRound
    );

    const previousCount =
      previousRound === "championship-series"
        ? 2
        : 4;

    if (
      previousSeries.length !== previousCount ||
      previousSeries.some(
        item =>
          item.status !== "completed" ||
          item.completedDate === null ||
          item.winnerTeamId === null ||
          item.loserTeamId === null
      )
    ) {
      throw new Error("Previous postseason round is incomplete.");
    }

    latestCompletion = previousSeries
      .map(item => item.completedDate!)
      .sort()
      .at(-1)!;

    const previousGameIds = new Set(
      previousSeries.flatMap(item => item.gameIds)
    );

    const previousGames = simulation.games.filter(
      game => previousGameIds.has(game.id)
    );

    if (
      previousGames.length !== previousGameIds.size ||
      previousGames.some(
        game =>
          game.status !== "completed" &&
          game.status !== "cancelled"
      )
    ) {
      throw new Error("Previous postseason games remain unresolved.");
    }
  }

  if (latestCompletion > universe.currentDate) {
    throw new Error("Previous round completion is in the future.");
  }

  const earliestStart =
    addPostseasonCalendarDays(latestCompletion, 2);

  const nextCalendarDay =
    addPostseasonCalendarDays(universe.currentDate, 1);

  const startDate =
    earliestStart > nextCalendarDay
      ? earliestStart
      : nextCalendarDay;

  if (
    Number(startDate.slice(0, 4)) !== universe.season
  ) {
    throw new Error("Postseason calendar crosses season boundary.");
  }

  return startDate;
}

export function coordinatePostseasonCalendar(
  universe: GMUniverse
): GMUniverse {
  const postseason = universe.postseason;

  if (
    !postseason ||
    postseason.status !== "in-progress"
  ) {
    return universe;
  }

  if (postseason.currentRound === null) {
    throw new Error("Active postseason has no current round.");
  }

  const startDate = getPostseasonRoundStartDate(
    universe,
    postseason.currentRound
  );

  return schedulePostseasonRound(
    universe,
    startDate
  );
}
