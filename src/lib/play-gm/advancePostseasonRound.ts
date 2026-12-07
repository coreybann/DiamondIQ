import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonQualifier,
  GMPostseasonSeries,
  GMPostseasonLeague,
} from "./postseasonTypes";

import {
  getPostseasonSeriesFormat,
} from "./initializePostseason";

import {
  getWildCardBracketPath,
} from "./initializePostseasonBracket";

export function createLeaguePlayoffSeries(
  season: number,
  round: "division-series" | "championship-series",
  league: GMPostseasonLeague,
  first: GMPostseasonQualifier,
  second: GMPostseasonQualifier
): GMPostseasonSeries {
  if (
    first.teamId === second.teamId ||
    first.league !== league ||
    second.league !== league ||
    first.seed === second.seed ||
    first.eliminated ||
    second.eliminated
  ) {
    throw new Error("Invalid advancing postseason teams.");
  }

  const [higher, lower] =
    [first, second].sort(
      (a, b) => a.seed - b.seed
    );

  const format =
    getPostseasonSeriesFormat(round);

  return {
    id:
      `postseason-${season}-${league}-${round}-` +
      `${higher.seed}-${lower.seed}`,
    season,
    round,
    league,
    higherSeedTeamId: higher.teamId,
    lowerSeedTeamId: lower.teamId,
    homeFieldTeamId: higher.teamId,
    bestOf: format.bestOf,
    winsRequired: format.winsRequired,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    gameIds: [],
    completedGameIds: [],
    status: "scheduled",
    winnerTeamId: null,
    loserTeamId: null,
    startDate: null,
    completedDate: null,
  };
}

export function advancePostseasonRound(
  universe: GMUniverse
): GMUniverse {
  const postseason = universe.postseason;
  const simulation = universe.gameSimulation;

  if (!postseason) {
    return universe;
  }

  if (
    postseason.season !== universe.season ||
    !simulation ||
    simulation.season !== universe.season
  ) {
    throw new Error("Current postseason state required.");
  }

  if (
    postseason.status !== "in-progress" ||
    (
      postseason.currentRound !== "wild-card" &&
      postseason.currentRound !== "division-series"
    )
  ) {
    return universe;
  }

  const round = postseason.currentRound;

  const currentSeries = postseason.series.filter(
    item => item.round === round
  );

  if (
    currentSeries.length !== 4 ||
    new Set(
      currentSeries.map(item => item.id)
    ).size !== 4
  ) {
    throw new Error("Invalid current postseason bracket.");
  }

  if (
    currentSeries.some(
      item => item.status !== "completed"
    )
  ) {
    return universe;
  }

  const qualifiers = postseason.qualifiers;

  function getTeam(
    teamId: number | null
  ): GMPostseasonQualifier {
    const matches = qualifiers.filter(
      team => team.teamId === teamId
    );

    if (matches.length !== 1) {
      throw new Error("Invalid postseason team reference.");
    }

    return matches[0];
  }

  for (const item of currentSeries) {
    const winner = getTeam(item.winnerTeamId);
    const loser = getTeam(item.loserTeamId);

    const participants = [
      item.higherSeedTeamId,
      item.lowerSeedTeamId,
    ];

    if (
      winner.teamId === loser.teamId ||
      !participants.includes(winner.teamId) ||
      !participants.includes(loser.teamId) ||
      winner.eliminated ||
      !loser.eliminated ||
      loser.eliminatedRound !== round ||
      winner.league !== item.league ||
      loser.league !== item.league ||
      item.completedDate === null ||
      item.completedDate > universe.currentDate
    ) {
      throw new Error("Current series has not been resolved.");
    }

    const games = simulation.games.filter(
      game => item.gameIds.includes(game.id)
    );

    if (
      item.gameIds.length !== item.bestOf ||
      games.length !== item.bestOf ||
      games.some(
        game =>
          game.status !== "completed" &&
          game.status !== "cancelled"
      )
    ) {
      throw new Error("Current series has unresolved games.");
    }
  }

  const nextRound =
    round === "wild-card"
      ? "division-series"
      : "championship-series";

  if (
    postseason.series.some(
      item => item.round === nextRound
    )
  ) {
    throw new Error("Next postseason round already exists.");
  }

  const nextSeries: GMPostseasonSeries[] = [];

  for (const league of ["AL", "NL"] as const) {
    const leagueSeries = currentSeries.filter(
      item => item.league === league
    );

    if (leagueSeries.length !== 2) {
      throw new Error("Invalid league postseason bracket.");
    }

    if (round === "wild-card") {
      for (const item of leagueSeries) {
        const path = getWildCardBracketPath(
          qualifiers,
          item
        );

        nextSeries.push(
          createLeaguePlayoffSeries(
            universe.season,
            "division-series",
            league,
            getTeam(path.opponentTeamId),
            getTeam(item.winnerTeamId)
          )
        );
      }
    } else {
      nextSeries.push(
        createLeaguePlayoffSeries(
          universe.season,
          "championship-series",
          league,
          getTeam(leagueSeries[0].winnerTeamId),
          getTeam(leagueSeries[1].winnerTeamId)
        )
      );
    }
  }

  const advancingIds = nextSeries.flatMap(
    item => [
      item.higherSeedTeamId,
      item.lowerSeedTeamId,
    ]
  );

  if (
    new Set(advancingIds).size !== advancingIds.length
  ) {
    throw new Error("Duplicate advancing postseason team.");
  }

  const remainingIds = qualifiers
    .filter(team => !team.eliminated)
    .map(team => team.teamId);

  if (
    remainingIds.length !== advancingIds.length ||
    remainingIds.some(
      id => !advancingIds.includes(id)
    )
  ) {
    throw new Error("Advancing teams do not match surviving qualifiers.");
  }

  return {
    ...universe,
    postseason: {
      ...postseason,
      currentRound: nextRound,
      series: [
        ...postseason.series,
        ...nextSeries,
      ],
    },
  };
}
