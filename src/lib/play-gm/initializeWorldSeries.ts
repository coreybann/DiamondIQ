import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonQualifier,
  GMPostseasonSeries,
} from "./postseasonTypes";

export function selectWorldSeriesHomeField(
  first: GMPostseasonQualifier,
  second: GMPostseasonQualifier
): number {
  if (
    first.teamId === second.teamId ||
    first.league === second.league ||
    first.eliminated ||
    second.eliminated
  ) {
    throw new Error("Invalid World Series participants.");
  }

  for (const team of [first, second]) {
    if (
      !Number.isSafeInteger(team.regularSeasonWins) ||
      !Number.isSafeInteger(team.regularSeasonLosses) ||
      team.regularSeasonWins < 0 ||
      team.regularSeasonLosses < 0 ||
      team.regularSeasonWins +
        team.regularSeasonLosses !== 162
    ) {
      throw new Error("Invalid regular-season record.");
    }
  }

  if (
    first.regularSeasonWins !==
    second.regularSeasonWins
  ) {
    return first.regularSeasonWins >
      second.regularSeasonWins
        ? first.teamId
        : second.teamId;
  }

  // Provisional deterministic fallback for tied records.
  return Math.min(
    first.teamId,
    second.teamId
  );
}

export function initializeWorldSeries(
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
    postseason.currentRound !== "championship-series"
  ) {
    return universe;
  }

  const championshipSeries =
    postseason.series.filter(
      item => item.round === "championship-series"
    );

  if (championshipSeries.length !== 2) {
    throw new Error("Invalid league championship bracket.");
  }

  if (
    championshipSeries.some(
      item => item.status !== "completed"
    )
  ) {
    return universe;
  }

  const alcs = championshipSeries.find(
    item => item.league === "AL"
  );

  const nlcs = championshipSeries.find(
    item => item.league === "NL"
  );

  if (!alcs || !nlcs) {
    throw new Error("Both league championships are required.");
  }

  function getChampion(
    series: GMPostseasonSeries
  ): GMPostseasonQualifier {
    const winner = postseason!.qualifiers.find(
      team => team.teamId === series.winnerTeamId
    );

    const loser = postseason!.qualifiers.find(
      team => team.teamId === series.loserTeamId
    );

    const participants = [
      series.higherSeedTeamId,
      series.lowerSeedTeamId,
    ];

    if (
      !winner ||
      !loser ||
      winner.teamId === loser.teamId ||
      !participants.includes(winner.teamId) ||
      !participants.includes(loser.teamId) ||
      winner.league !== series.league ||
      loser.league !== series.league ||
      winner.eliminated ||
      !loser.eliminated ||
      loser.eliminatedRound !== "championship-series" ||
      series.completedDate === null ||
      series.completedDate > universe.currentDate ||
      series.bestOf !== 7 ||
      series.winsRequired !== 4
    ) {
      throw new Error("League championship remains unresolved.");
    }

    const winnerWins =
      winner.teamId === series.higherSeedTeamId
        ? series.higherSeedWins
        : series.lowerSeedWins;

    const loserWins =
      loser.teamId === series.higherSeedTeamId
        ? series.higherSeedWins
        : series.lowerSeedWins;

    if (
      winnerWins !== 4 ||
      loserWins < 0 ||
      loserWins >= 4 ||
      series.completedGameIds.length !==
        winnerWins + loserWins
    ) {
      throw new Error("Invalid league championship result.");
    }

    const games = simulation!.games.filter(
      game => series.gameIds.includes(game.id)
    );

    if (
      series.gameIds.length !== 7 ||
      new Set(series.gameIds).size !== 7 ||
      games.length !== 7 ||
      new Set(games.map(game => game.id)).size !== 7 ||
      games.some(game =>
        game.status !== "completed" &&
        game.status !== "cancelled"
      )
    ) {
      throw new Error("League championship games remain unresolved.");
    }

    return winner;
  }

  const alChampion = getChampion(alcs);
  const nlChampion = getChampion(nlcs);

  const survivors = postseason.qualifiers.filter(
    team => !team.eliminated
  );

  if (
    survivors.length !== 2 ||
    !survivors.some(
      team => team.teamId === alChampion.teamId
    ) ||
    !survivors.some(
      team => team.teamId === nlChampion.teamId
    )
  ) {
    throw new Error("Invalid remaining postseason teams.");
  }

  if (
    postseason.series.some(
      item => item.round === "world-series"
    ) ||
    postseason.americanLeagueChampionTeamId !== null ||
    postseason.nationalLeagueChampionTeamId !== null
  ) {
    throw new Error("World Series already initialized.");
  }

  const homeFieldTeamId =
    selectWorldSeriesHomeField(
      alChampion,
      nlChampion
    );

  const homeFieldChampion =
    alChampion.teamId === homeFieldTeamId
      ? alChampion
      : nlChampion;

  const opponent =
    homeFieldChampion.teamId === alChampion.teamId
      ? nlChampion
      : alChampion;

  const worldSeries: GMPostseasonSeries = {
    id: `postseason-${universe.season}-world-series`,
    season: universe.season,
    round: "world-series",
    league: null,
    higherSeedTeamId: homeFieldChampion.teamId,
    lowerSeedTeamId: opponent.teamId,
    homeFieldTeamId,
    bestOf: 7,
    winsRequired: 4,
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

  return {
    ...universe,
    postseason: {
      ...postseason,
      americanLeagueChampionTeamId:
        alChampion.teamId,
      nationalLeagueChampionTeamId:
        nlChampion.teamId,
      currentRound: "world-series",
      series: [
        ...postseason.series,
        worldSeries,
      ],
    },
  };
}
