import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonRound,
  GMPostseasonSeries,
} from "./postseasonTypes";

import {
  getPostseasonSeriesFormat,
} from "./initializePostseason";

type ScheduledGame = NonNullable<
  GMUniverse["gameSimulation"]
>["games"][number];

export function getPostseasonHomeFieldPattern(
  round: GMPostseasonRound
): readonly boolean[] {
  switch (round) {
    case "wild-card":
      return [true, true, true];

    case "division-series":
      return [true, true, false, false, true];

    case "championship-series":
    case "world-series":
      return [
        true, true,
        false, false, false,
        true, true,
      ];

    default:
      throw new Error("Unknown postseason round.");
  }
}

export function getPostseasonGameDayOffsets(
  round: GMPostseasonRound
): readonly number[] {
  switch (round) {
    case "wild-card":
      return [0, 1, 2];

    case "division-series":
      return [0, 1, 3, 4, 6];

    case "championship-series":
    case "world-series":
      return [0, 1, 3, 4, 5, 7, 8];

    default:
      throw new Error("Unknown postseason round.");
  }
}

function validateDate(date: string): number {
  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date
  ) {
    throw new Error("Invalid postseason scheduling date.");
  }

  return timestamp;
}

export function buildPostseasonSeriesSchedule(
  series: GMPostseasonSeries,
  startDate: string
): ScheduledGame[] {
  const timestamp = validateDate(startDate);

  if (
    !Number.isInteger(series.season) ||
    series.season < 2022 ||
    Number(startDate.slice(0, 4)) !== series.season
  ) {
    throw new Error("Invalid postseason scheduling season.");
  }

  const format =
    getPostseasonSeriesFormat(series.round);

  if (
    series.bestOf !== format.bestOf ||
    series.winsRequired !== format.winsRequired ||
    series.status !== "scheduled" ||
    series.higherSeedWins !== 0 ||
    series.lowerSeedWins !== 0 ||
    series.winnerTeamId !== null ||
    series.loserTeamId !== null ||
    series.gameIds.length !== 0 ||
    series.completedGameIds.length !== 0 ||
    series.startDate !== null ||
    series.completedDate !== null
  ) {
    throw new Error("Series is not eligible for initial scheduling.");
  }

  const participants = [
    series.higherSeedTeamId,
    series.lowerSeedTeamId,
  ];

  if (
    !series.id.trim() ||
    participants.some(
      id => !Number.isSafeInteger(id) || id <= 0
    ) ||
    participants[0] === participants[1] ||
    !participants.includes(series.homeFieldTeamId)
  ) {
    throw new Error("Invalid postseason series participants.");
  }

  const homeFieldTeamId =
    series.homeFieldTeamId;

  const opponentTeamId = participants.find(
    id => id !== homeFieldTeamId
  )!;

  const pattern =
    getPostseasonHomeFieldPattern(series.round);

  const offsets =
    getPostseasonGameDayOffsets(series.round);

  return pattern.map((homeFieldHosts, index) => {
    const date = new Date(
      timestamp + offsets[index] * 86400000
    ).toISOString().slice(0, 10);

    if (
      Number(date.slice(0, 4)) !== series.season
    ) {
      throw new Error("Postseason schedule crosses season boundary.");
    }

    return {
      id: `${series.id}-game-${index + 1}`,
      season: series.season,
      date,
      gameType: "postseason",
      homeTeamId: homeFieldHosts
        ? homeFieldTeamId
        : opponentTeamId,
      awayTeamId: homeFieldHosts
        ? opponentTeamId
        : homeFieldTeamId,
      status: "scheduled",
      gameNumber: index + 1,
      scheduledInnings: 9,
      source: "simulated",
      result: null,
    };
  });
}

export function schedulePostseasonRound(
  universe: GMUniverse,
  startDate: string
): GMUniverse {
  validateDate(startDate);
  validateDate(universe.currentDate);

  const postseason = universe.postseason;
  const simulation = universe.gameSimulation;

  if (
    !postseason ||
    !simulation ||
    postseason.season !== universe.season ||
    simulation.season !== universe.season ||
    postseason.status !== "in-progress" ||
    postseason.currentRound === null
  ) {
    throw new Error("Active postseason round required.");
  }

  const series = postseason.series.filter(
    item => item.round === postseason.currentRound
  );

  const expectedSeriesCount =
    postseason.currentRound === "world-series"
      ? 1
      : postseason.currentRound === "championship-series"
        ? 2
        : 4;

  if (series.length !== expectedSeriesCount) {
    throw new Error("Incomplete postseason round.");
  }

  const existingGameIds = new Set(
    simulation.games.map(game => game.id)
  );

  if (
    series.every(item => item.gameIds.length > 0)
  ) {
    if (
      series.some(item =>
        item.startDate !== startDate ||
        item.gameIds.some(
          id => !existingGameIds.has(id)
        )
      )
    ) {
      throw new Error("Conflicting postseason schedule.");
    }

    return universe;
  }

  if (
    series.some(item => item.gameIds.length > 0)
  ) {
    throw new Error("Partially scheduled postseason round.");
  }

  if (startDate <= universe.currentDate) {
    throw new Error("Postseason games must be scheduled in the future.");
  }

  if (
    simulation.games.some(game =>
      game.gameType === "regular-season" &&
      (
        game.status !== "completed" ||
        game.date >= startDate
      )
    )
  ) {
    throw new Error("Regular season must finish before postseason scheduling.");
  }

  const organizationIds = new Set(
    universe.teams.map(team => team.id)
  );

  const participants = series.flatMap(item => [
    item.higherSeedTeamId,
    item.lowerSeedTeamId,
  ]);

  if (
    new Set(participants).size !== participants.length ||
    participants.some(
      id => !organizationIds.has(id)
    ) ||
    new Set(series.map(item => item.id)).size !==
      series.length
  ) {
    throw new Error("Invalid postseason round participants.");
  }

  const schedules = new Map<
    string,
    ScheduledGame[]
  >();

  for (const item of series) {
    const games = buildPostseasonSeriesSchedule(
      item,
      startDate
    );

    for (const game of games) {
      if (existingGameIds.has(game.id)) {
        throw new Error("Duplicate postseason game ID.");
      }

      existingGameIds.add(game.id);
    }

    schedules.set(item.id, games);
  }

  const newGames = [...schedules.values()].flat();

  return {
    ...universe,
    postseason: {
      ...postseason,
      series: postseason.series.map(item => {
        const games = schedules.get(item.id);

        return games
          ? {
              ...item,
              startDate,
              gameIds: games.map(game => game.id),
            }
          : item;
      }),
    },
    gameSimulation: {
      ...simulation,
      scheduleSource:
        simulation.scheduleSource === "mlb-schedule"
          ? "mixed"
          : simulation.scheduleSource,
      games: [
        ...simulation.games,
        ...newGames,
      ],
    },
  };
}
