import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMArchivedSeason,
} from "./seasonArchiveTypes";

import {
  initializeSeasonHistory,
} from "./initializeSeasonHistory";

export type GMHistoricalTeamSeason = {
  season: number;
  teamId: number;
  teamName: string;
  wins: number;
  losses: number;
  winningPercentage: number;
  runsScored: number;
  runsAllowed: number;
  runDifferential: number;
  madePostseason: boolean;
  postseasonFinish: number | null;
  leagueChampion: boolean;
  worldSeriesChampion: boolean;
  worldSeriesRunnerUp: boolean;
  payrollMillions: number;
  payrollKnown: boolean;
};

export type GMHistoricalTeamSummary = {
  teamId: number;
  seasonsCompleted: number;
  wins: number;
  losses: number;
  winningPercentage: number | null;
  runsScored: number;
  runsAllowed: number;
  postseasonAppearances: number;
  leagueChampionships: number;
  worldSeriesAppearances: number;
  worldSeriesChampionships: number;
  bestSeason: GMHistoricalTeamSeason | null;
  seasons: GMHistoricalTeamSeason[];
};

export function getArchivedSeasons(
  universe: GMUniverse
): GMArchivedSeason[] {
  const initialized =
    initializeSeasonHistory(universe);

  return structuredClone(
    initialized.seasonHistory!.archives
  ).sort(
    (a, b) => b.season - a.season
  );
}

export function getArchivedSeason(
  universe: GMUniverse,
  season: number
): GMArchivedSeason | null {
  if (
    !Number.isSafeInteger(season) ||
    season < 1876 ||
    season > 9999
  ) {
    throw new Error("Invalid historical season.");
  }

  return getArchivedSeasons(universe).find(
    archive => archive.season === season
  ) ?? null;
}

export function getLatestArchivedSeason(
  universe: GMUniverse
): GMArchivedSeason | null {
  return getArchivedSeasons(universe)[0] ?? null;
}

export function getChampionshipHistory(
  universe: GMUniverse
) {
  return getArchivedSeasons(universe).map(
    archive => ({
      season: archive.season,
      completedDate:
        archive.postseasonCompletedDate,
      americanLeagueChampionTeamId:
        archive.americanLeagueChampionTeamId,
      nationalLeagueChampionTeamId:
        archive.nationalLeagueChampionTeamId,
      worldSeriesChampionTeamId:
        archive.worldSeriesChampionTeamId,
      worldSeriesRunnerUpTeamId:
        archive.worldSeriesRunnerUpTeamId,
    })
  );
}

export function getHistoricalTeamSeasons(
  universe: GMUniverse,
  teamId: number
): GMHistoricalTeamSeason[] {
  if (
    !universe.teams.some(
      team => team.id === teamId
    )
  ) {
    throw new Error("Unknown historical organization.");
  }

  return getArchivedSeasons(universe).map(
    archive => {
      const record = archive.standings.teams.find(
        team => team.teamId === teamId
      );

      const roster = archive.teamRosters.find(
        team => team.teamId === teamId
      );

      const playoff = archive.postseasonStatistics.find(
        team => team.teamId === teamId
      );

      if (!record || !roster) {
        throw new Error("Missing historical organization records.");
      }

      const games = record.wins + record.losses;

      if (games <= 0) {
        throw new Error("Invalid historical win-loss record.");
      }

      return {
        season: archive.season,
        teamId,
        teamName: roster.teamName,
        wins: record.wins,
        losses: record.losses,
        winningPercentage: record.wins / games,
        runsScored: record.runsScored,
        runsAllowed: record.runsAllowed,
        runDifferential:
          record.runsScored - record.runsAllowed,
        madePostseason: playoff !== undefined,
        postseasonFinish:
          playoff?.postseasonFinish ?? null,
        leagueChampion:
          archive.americanLeagueChampionTeamId === teamId ||
          archive.nationalLeagueChampionTeamId === teamId,
        worldSeriesChampion:
          archive.worldSeriesChampionTeamId === teamId,
        worldSeriesRunnerUp:
          archive.worldSeriesRunnerUpTeamId === teamId,
        payrollMillions: roster.payrollMillions,
        payrollKnown: roster.payrollKnown,
      };
    }
  );
}

export function getHistoricalTeamSummary(
  universe: GMUniverse,
  teamId: number
): GMHistoricalTeamSummary {
  const seasons =
    getHistoricalTeamSeasons(universe, teamId);

  const wins = seasons.reduce(
    (sum, season) => sum + season.wins,
    0
  );

  const losses = seasons.reduce(
    (sum, season) => sum + season.losses,
    0
  );

  const bestSeason = [...seasons].sort(
    (a, b) =>
      b.winningPercentage - a.winningPercentage ||
      b.runDifferential - a.runDifferential ||
      b.season - a.season
  )[0] ?? null;

  return {
    teamId,
    seasonsCompleted: seasons.length,
    wins,
    losses,
    winningPercentage:
      wins + losses > 0
        ? wins / (wins + losses)
        : null,
    runsScored: seasons.reduce(
      (sum, season) => sum + season.runsScored,
      0
    ),
    runsAllowed: seasons.reduce(
      (sum, season) => sum + season.runsAllowed,
      0
    ),
    postseasonAppearances: seasons.filter(
      season => season.madePostseason
    ).length,
    leagueChampionships: seasons.filter(
      season => season.leagueChampion
    ).length,
    worldSeriesAppearances: seasons.filter(
      season =>
        season.worldSeriesChampion ||
        season.worldSeriesRunnerUp
    ).length,
    worldSeriesChampionships: seasons.filter(
      season => season.worldSeriesChampion
    ).length,
    bestSeason,
    seasons,
  };
}

export function getArchivedTeamRoster(
  universe: GMUniverse,
  season: number,
  teamId: number
) {
  const archive =
    getArchivedSeason(universe, season);

  if (!archive) return null;

  const roster = archive.teamRosters.find(
    team => team.teamId === teamId
  );

  if (!roster) return null;

  const playerIds = new Set(roster.playerIds);

  const players = archive.players.filter(
    player => playerIds.has(player.id)
  );

  if (
    players.length !== playerIds.size ||
    players.some(
      player => player.organizationId !== teamId
    )
  ) {
    throw new Error("Invalid archived roster ownership.");
  }

  return {
    season,
    ...roster,
    players,
  };
}
