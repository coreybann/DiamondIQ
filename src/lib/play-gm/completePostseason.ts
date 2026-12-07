import type {
  GMUniverse,
} from "./universeTypes";

import {
  resolvePostseasonSeries,
} from "./resolvePostseasonSeries";

export function completePostseason(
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

  if (postseason.status === "completed") {
    if (
      postseason.worldSeriesChampionTeamId === null ||
      postseason.worldSeriesRunnerUpTeamId === null ||
      postseason.completedDate === null ||
      postseason.currentRound !== null
    ) {
      throw new Error("Inconsistent completed postseason.");
    }

    return universe;
  }

  if (
    postseason.status !== "in-progress" ||
    postseason.currentRound !== "world-series"
  ) {
    return universe;
  }

  const finals = postseason.series.filter(
    item => item.round === "world-series"
  );

  if (finals.length !== 1) {
    throw new Error("Exactly one World Series required.");
  }

  const final = finals[0];

  if (final.status !== "completed") {
    return universe;
  }

  if (
    final.winnerTeamId === null ||
    final.loserTeamId === null ||
    final.completedDate === null ||
    final.completedDate > universe.currentDate ||
    final.bestOf !== 7 ||
    final.winsRequired !== 4 ||
    final.league !== null
  ) {
    throw new Error("Invalid World Series championship result.");
  }

  const leagueChampions = [
    postseason.americanLeagueChampionTeamId,
    postseason.nationalLeagueChampionTeamId,
  ];

  if (
    leagueChampions.some(id => id === null) ||
    new Set(leagueChampions).size !== 2 ||
    !leagueChampions.includes(final.winnerTeamId) ||
    !leagueChampions.includes(final.loserTeamId)
  ) {
    throw new Error("World Series teams must be league champions.");
  }

  if (
    postseason.worldSeriesChampionTeamId !== null ||
    postseason.worldSeriesRunnerUpTeamId !== null ||
    postseason.completedDate !== null
  ) {
    throw new Error("World championship already recorded.");
  }

  const resolved = resolvePostseasonSeries(
    universe,
    final.id
  ).universe;

  const state = resolved.postseason!;

  const expectedRounds = [
    ["wild-card", 4],
    ["division-series", 4],
    ["championship-series", 2],
    ["world-series", 1],
  ] as const;

  if (
    state.series.length !== 11 ||
    new Set(
      state.series.map(item => item.id)
    ).size !== 11 ||
    expectedRounds.some(
      ([round, count]) =>
        state.series.filter(
          item => item.round === round
        ).length !== count
    ) ||
    state.series.some(
      item =>
        item.status !== "completed" ||
        item.winnerTeamId === null ||
        item.loserTeamId === null ||
        item.completedDate === null ||
        item.completedDate > final.completedDate!
    )
  ) {
    throw new Error("Postseason bracket remains incomplete.");
  }

  const survivors = state.qualifiers.filter(
    team => !team.eliminated
  );

  const runnerUp = state.qualifiers.find(
    team => team.teamId === final.loserTeamId
  );

  if (
    state.qualifiers.length !== 12 ||
    new Set(
      state.qualifiers.map(team => team.teamId)
    ).size !== 12 ||
    survivors.length !== 1 ||
    survivors[0].teamId !== final.winnerTeamId ||
    !runnerUp ||
    !runnerUp.eliminated ||
    runnerUp.eliminatedRound !== "world-series"
  ) {
    throw new Error("Invalid final postseason elimination state.");
  }

  const playoffGames =
    resolved.gameSimulation!.games.filter(
      game => game.gameType === "postseason"
    );

  const scheduledIds = state.series.flatMap(
    item => item.gameIds
  );

  if (
    new Set(scheduledIds).size !== scheduledIds.length ||
    playoffGames.length !== scheduledIds.length ||
    new Set(
      playoffGames.map(game => game.id)
    ).size !== playoffGames.length ||
    playoffGames.some(
      game =>
        !scheduledIds.includes(game.id) ||
        (
          game.status !== "completed" &&
          game.status !== "cancelled"
        )
    )
  ) {
    throw new Error("Unresolved postseason schedule.");
  }

  const completedIds = playoffGames
    .filter(game => game.status === "completed")
    .map(game => game.id);

  const seriesCompletedIds = state.series.flatMap(
    item => item.completedGameIds
  );

  if (
    new Set(state.processedGameIds).size !==
      state.processedGameIds.length ||
    new Set(seriesCompletedIds).size !==
      seriesCompletedIds.length ||
    completedIds.length !==
      state.processedGameIds.length ||
    completedIds.length !==
      seriesCompletedIds.length ||
    completedIds.some(
      id =>
        !state.processedGameIds.includes(id) ||
        !seriesCompletedIds.includes(id)
    )
  ) {
    throw new Error("Incomplete postseason result history.");
  }

  return {
    ...resolved,
    postseason: {
      ...state,
      status: "completed",
      currentRound: null,
      worldSeriesChampionTeamId:
        final.winnerTeamId,
      worldSeriesRunnerUpTeamId:
        final.loserTeamId,
      completedDate: final.completedDate,
    },
  };
}
