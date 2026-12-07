import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMArchivedSeason,
} from "./seasonArchiveTypes";

import {
  initializeSeasonHistory,
} from "./initializeSeasonHistory";

import {
  completePostseason,
} from "./completePostseason";

import {
  calculatePostseasonStatistics,
} from "./calculatePostseasonStatistics";

export function archiveCompletedSeason(
  universe: GMUniverse
): GMUniverse {
  const current = initializeSeasonHistory(universe);

  const history = current.seasonHistory!;

  const existing = history.archives.find(
    archive => archive.season === current.season
  );

  if (existing) {
    return current;
  }

  const simulation = current.gameSimulation;
  const postseason = current.postseason;

  if (
    !simulation ||
    simulation.season !== current.season ||
    !simulation.simulatedStandings ||
    simulation.simulatedStandings.season !== current.season
  ) {
    throw new Error("Completed regular-season records required.");
  }

  if (
    !postseason ||
    postseason.season !== current.season ||
    postseason.status !== "completed" ||
    postseason.currentRound !== null ||
    !postseason.completedDate ||
    postseason.americanLeagueChampionTeamId === null ||
    postseason.nationalLeagueChampionTeamId === null ||
    postseason.worldSeriesChampionTeamId === null ||
    postseason.worldSeriesRunnerUpTeamId === null
  ) {
    throw new Error("Completed postseason required.");
  }

  completePostseason(current);

  const regularGames = simulation.games.filter(
    game => game.gameType === "regular-season"
  );

  if (
    regularGames.length !== 2430 ||
    new Set(regularGames.map(game => game.id)).size !== 2430 ||
    regularGames.some(
      game =>
        game.season !== current.season ||
        game.status !== "completed" ||
        game.result === null ||
        game.result.completedDate > current.currentDate
    )
  ) {
    throw new Error("Incomplete regular-season schedule.");
  }

  const regularSeasonCompletedDate =
    regularGames
      .map(game => game.result!.completedDate)
      .sort()
      .at(-1)!;

  if (
    postseason.completedDate < regularSeasonCompletedDate ||
    postseason.completedDate > current.currentDate
  ) {
    throw new Error("Invalid season completion chronology.");
  }

  const standings = simulation.simulatedStandings;

  const teamIds = new Set(
    current.teams.map(team => team.id)
  );

  if (
    current.teams.length !== 30 ||
    teamIds.size !== 30 ||
    standings.teams.length !== 30 ||
    new Set(
      standings.teams.map(team => team.teamId)
    ).size !== 30 ||
    standings.teams.some(
      team =>
        !teamIds.has(team.teamId) ||
        !Number.isSafeInteger(team.wins) ||
        !Number.isSafeInteger(team.losses) ||
        team.wins < 0 ||
        team.losses < 0 ||
        team.wins + team.losses !== 162
    )
  ) {
    throw new Error("Invalid final regular-season standings.");
  }

  const processedRegularGames = new Set(
    standings.processedGameIds
  );

  if (
    standings.processedGameIds.length !== 2430 ||
    processedRegularGames.size !== 2430 ||
    regularGames.some(
      game => !processedRegularGames.has(game.id)
    )
  ) {
    throw new Error("Incomplete regular-season processing history.");
  }

  const postseasonStatistics =
    calculatePostseasonStatistics(current);

  if (
    postseasonStatistics.length !== 12 ||
    postseasonStatistics[0].teamId !==
      postseason.worldSeriesChampionTeamId ||
    postseasonStatistics[1].teamId !==
      postseason.worldSeriesRunnerUpTeamId ||
    postseason.series.length !== 11 ||
    postseason.series.some(
      series => series.status !== "completed"
    )
  ) {
    throw new Error("Invalid final postseason records.");
  }

  const archive: GMArchivedSeason = structuredClone({
    modelVersion: 1 as const,
    season: current.season,
    archivedDate: current.currentDate,
    regularSeasonCompletedDate,
    postseasonCompletedDate: postseason.completedDate,
    americanLeagueChampionTeamId:
      postseason.americanLeagueChampionTeamId,
    nationalLeagueChampionTeamId:
      postseason.nationalLeagueChampionTeamId,
    worldSeriesChampionTeamId:
      postseason.worldSeriesChampionTeamId,
    worldSeriesRunnerUpTeamId:
      postseason.worldSeriesRunnerUpTeamId,
    standings,
    seasonStatistics:
      simulation.seasonStatistics ?? null,
    postseason,
    postseasonStatistics,
    teamRosters: current.teams.map(team => ({
      teamId: team.id,
      teamName: team.name,
      abbreviation: team.abbreviation,
      playerIds: team.playerIds,
      payrollMillions: team.payrollMillions,
      payrollKnown: team.payrollKnown,
    })),
    players: current.players,
    transactions: current.transactions.filter(
      transaction =>
        transaction.date <= current.currentDate
    ),
  });

  return {
    ...current,
    seasonHistory: {
      ...history,
      archives: [
        ...history.archives,
        archive,
      ].sort(
        (a, b) => a.season - b.season
      ),
    },
  };
}
