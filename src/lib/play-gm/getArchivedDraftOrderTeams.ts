import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftOrderTeam,
} from "./initializeDraftOrder";

export function getArchivedDraftOrderTeams(
  universe: GMUniverse,
  lotteryRestrictedTeamIds: ReadonlySet<number> = new Set()
): GMDraftOrderTeam[] | null {
  const previousSeason = universe.season - 1;

  const archives =
    universe.seasonHistory?.archives.filter(
      archive => archive.season === previousSeason
    ) ?? [];

  if (archives.length === 0) {
    return null;
  }

  if (archives.length !== 1) {
    throw new Error("Duplicate previous-season archives.");
  }

  const archive = archives[0];

  const standings = archive.standings.teams;
  const postseason = archive.postseasonStatistics;

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    teamIds.size !== 30 ||
    universe.teams.length !== 30 ||
    archive.standings.season !== previousSeason ||
    standings.length !== 30 ||
    new Set(
      standings.map(record => record.teamId)
    ).size !== 30 ||
    standings.some(
      record => !teamIds.has(record.teamId)
    )
  ) {
    throw new Error("Invalid archived draft standings.");
  }

  if (
    postseason.length !== 12 ||
    new Set(
      postseason.map(record => record.teamId)
    ).size !== 12 ||
    new Set(
      postseason.map(record => record.postseasonFinish)
    ).size !== 12 ||
    postseason.some(
      record =>
        !teamIds.has(record.teamId) ||
        record.postseasonFinish === null ||
        !Number.isSafeInteger(record.postseasonFinish) ||
        record.postseasonFinish < 1 ||
        record.postseasonFinish > 12
    )
  ) {
    throw new Error("Invalid archived postseason finishing order.");
  }

  for (const teamId of lotteryRestrictedTeamIds) {
    if (!teamIds.has(teamId)) {
      throw new Error("Unknown lottery-restricted organization.");
    }
  }

  const finishes = new Map(
    postseason.map(record => [
      record.teamId,
      record.postseasonFinish!,
    ])
  );

  if (
    finishes.get(
      archive.worldSeriesChampionTeamId
    ) !== 1 ||
    finishes.get(
      archive.worldSeriesRunnerUpTeamId
    ) !== 2
  ) {
    throw new Error("Archived championship order is inconsistent.");
  }

  const teams: GMDraftOrderTeam[] = standings.map(record => {
    if (
      !Number.isSafeInteger(record.wins) ||
      !Number.isSafeInteger(record.losses) ||
      record.wins < 0 ||
      record.losses < 0 ||
      record.wins + record.losses !== 162
    ) {
      throw new Error("Invalid archived regular-season record.");
    }

    const finish = finishes.get(record.teamId);

    return {
      teamId: record.teamId,
      wins: record.wins,
      losses: record.losses,
      madePostseason: finish !== undefined,
      lotteryRestricted:
        lotteryRestrictedTeamIds.has(record.teamId),
      ...(finish !== undefined
        ? { postseasonFinish: finish }
        : {}),
    };
  });

  const totalWins = teams.reduce(
    (sum, team) => sum + team.wins,
    0
  );

  const totalLosses = teams.reduce(
    (sum, team) => sum + team.losses,
    0
  );

  if (
    totalWins !== 2430 ||
    totalLosses !== 2430
  ) {
    throw new Error("Archived league records are inconsistent.");
  }

  return teams;
}
