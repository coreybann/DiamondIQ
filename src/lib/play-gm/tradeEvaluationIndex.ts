import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "./universeTypes";

export function createTradeEvaluationIndex(
  universe: GMUniverse
) {
  const playersById = new Map<number, GMPlayer[]>();
  const teamsById = new Map<number, GMTeam[]>();
  const rosters = new Map<number, GMPlayer[]>();
  const owners = new Map<number, Set<number>>();
  const fortyManCounts = new Map<number, number>();

  for (const player of universe.players) {
    const matches = playersById.get(player.id) ?? [];
    matches.push(player);
    playersById.set(player.id, matches);

    if (player.organizationId !== null) {
      const roster =
        rosters.get(player.organizationId) ?? [];

      roster.push(player);
      rosters.set(player.organizationId, roster);
    }
  }

  for (const team of universe.teams) {
    const matches = teamsById.get(team.id) ?? [];
    matches.push(team);
    teamsById.set(team.id, matches);

    let count = 0;

    for (const id of new Set(team.playerIds)) {
      const organizations = owners.get(id) ?? new Set();
      organizations.add(team.id);
      owners.set(id, organizations);

      count += (playersById.get(id) ?? [])
        .filter(p => p.onFortyMan).length;
    }

    fortyManCounts.set(team.id, count);
  }

  return {
    playersById,
    teamsById,
    rosters,
    owners,
    fortyManCounts,
  };
}

export type GMTradeEvaluationIndex =
  ReturnType<typeof createTradeEvaluationIndex>;
