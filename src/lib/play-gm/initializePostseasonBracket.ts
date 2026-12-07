import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonLeague,
  GMPostseasonSeries,
  GMPostseasonQualifier,
} from "./postseasonTypes";

import {
  getPostseasonSeriesFormat,
} from "./initializePostseason";

import {
  getPostseasonFirstRoundByes,
} from "./initializePostseasonQualification";

export const WILD_CARD_MATCHUPS = [
  {
    higherSeed: 3,
    lowerSeed: 6,
    divisionSeriesOpponentSeed: 2,
  },
  {
    higherSeed: 4,
    lowerSeed: 5,
    divisionSeriesOpponentSeed: 1,
  },
] as const;

export function getWildCardDivisionSeriesOpponent(
  higherSeed: number,
  lowerSeed: number
): number {
  const matchup = WILD_CARD_MATCHUPS.find(
    item =>
      item.higherSeed === higherSeed &&
      item.lowerSeed === lowerSeed
  );

  if (!matchup) {
    throw new Error("Invalid Wild Card bracket matchup.");
  }

  return matchup.divisionSeriesOpponentSeed;
}

export function buildWildCardSeries(
  season: number,
  qualifiers: readonly GMPostseasonQualifier[]
): GMPostseasonSeries[] {
  if (
    !Number.isInteger(season) ||
    season < 2022 ||
    season > 9999
  ) {
    throw new Error("Invalid postseason season.");
  }

  if (
    qualifiers.length !== 12 ||
    new Set(
      qualifiers.map(team => team.teamId)
    ).size !== 12 ||
    qualifiers.some(
      team =>
        team.eliminated ||
        team.eliminatedRound !== null
    )
  ) {
    throw new Error("Invalid opening postseason qualifiers.");
  }

  const series: GMPostseasonSeries[] = [];

  const format =
    getPostseasonSeriesFormat("wild-card");

  for (const league of ["AL", "NL"] as const) {
    getPostseasonFirstRoundByes(
      qualifiers,
      league
    );

    const teams = qualifiers.filter(
      team => team.league === league
    );

    for (const matchup of WILD_CARD_MATCHUPS) {
      const higher = teams.find(
        team => team.seed === matchup.higherSeed
      )!;

      const lower = teams.find(
        team => team.seed === matchup.lowerSeed
      )!;

      series.push({
        id:
          `postseason-${season}-${league}-wc-` +
          `${higher.seed}-${lower.seed}`,
        season,
        round: "wild-card",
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
      });
    }
  }

  return series;
}

export function getWildCardBracketPath(
  qualifiers: readonly GMPostseasonQualifier[],
  series: GMPostseasonSeries
): {
  league: GMPostseasonLeague;
  opponentSeed: number;
  opponentTeamId: number;
} {
  if (
    series.round !== "wild-card" ||
    series.league === null
  ) {
    throw new Error("Wild Card Series required.");
  }

  const league = series.league;

  getPostseasonFirstRoundByes(
    qualifiers,
    league
  );

  const higher = qualifiers.find(
    team =>
      team.teamId === series.higherSeedTeamId &&
      team.league === league
  );

  const lower = qualifiers.find(
    team =>
      team.teamId === series.lowerSeedTeamId &&
      team.league === league
  );

  if (!higher || !lower) {
    throw new Error("Invalid Wild Card participants.");
  }

  const opponentSeed =
    getWildCardDivisionSeriesOpponent(
      higher.seed,
      lower.seed
    );

  const opponent = qualifiers.find(
    team =>
      team.league === league &&
      team.seed === opponentSeed
  );

  if (!opponent) {
    throw new Error("Division Series opponent unavailable.");
  }

  return {
    league,
    opponentSeed,
    opponentTeamId: opponent.teamId,
  };
}

export function initializePostseasonBracket(
  universe: GMUniverse
): GMUniverse {
  const postseason = universe.postseason;

  if (
    !postseason ||
    postseason.season !== universe.season
  ) {
    throw new Error("Current postseason qualification required.");
  }

  if (postseason.series.length > 0) {
    if (
      postseason.status !== "in-progress" &&
      postseason.status !== "completed"
    ) {
      throw new Error("Inconsistent postseason bracket state.");
    }

    return universe;
  }

  if (
    postseason.status !== "qualified" ||
    postseason.currentRound !== null
  ) {
    throw new Error("Postseason qualification is incomplete.");
  }

  const organizationIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    postseason.qualifiers.some(
      team => !organizationIds.has(team.teamId)
    )
  ) {
    throw new Error("Unknown postseason organization.");
  }

  const series = buildWildCardSeries(
    universe.season,
    postseason.qualifiers
  );

  return {
    ...universe,
    postseason: {
      ...postseason,
      status: "in-progress",
      currentRound: "wild-card",
      series,
    },
  };
}
