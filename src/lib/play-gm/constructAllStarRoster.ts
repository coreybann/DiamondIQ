import type {
  GMAwardLeague,
  GMAllStarSelection,
} from "./awardsTypes";

import type {
  GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  selectAllStarPlayers,
  type GMAllStarCandidate,
} from "./selectAllStarPlayers";

export const GM_ALL_STAR_ROSTER_SIZE = 32;
export const GM_ALL_STAR_HITTER_COUNT = 20;
export const GM_ALL_STAR_PITCHER_COUNT = 12;

export type GMAllStarRosterResult = {
  league: GMAwardLeague;
  selections: GMAllStarSelection[];
  representedTeamIds: number[];
  unrepresentedTeamIds: number[];
  hitterCount: number;
  pitcherCount: number;
  complete: boolean;
  warnings: string[];
};

export function constructAllStarRoster(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague,
  leagueTeamIds: readonly number[],
  selectionDate: string,
  unavailablePlayerIds: ReadonlySet<number> =
    new Set<number>()
): GMAllStarRosterResult {
  const teams = new Set(leagueTeamIds);

  if (
    teams.size !== leagueTeamIds.length ||
    teams.size !== 15 ||
    leagueTeamIds.some(
      id => !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error("Invalid All-Star league teams.");
  }

  const available = players.filter(
    player =>
      player.league === league &&
      teams.has(player.teamId) &&
      !unavailablePlayerIds.has(player.playerId)
  );

  const pool = selectAllStarPlayers(
    available,
    league,
    selectionDate
  );

  const selections = [...pool.starters];

  const selectedIds = new Set(
    selections.map(row => row.playerId)
  );

  const represented = new Set(
    selections.map(row => row.teamId)
  );

  let hitterCount = selections.length;
  let pitcherCount = 0;

  const warnings: string[] = [];

  function canSelect(
    candidate: GMAllStarCandidate
  ): boolean {
    return (
      !selectedIds.has(candidate.playerId) &&
      (
        candidate.role === "pitcher"
          ? pitcherCount < GM_ALL_STAR_PITCHER_COUNT
          : hitterCount < GM_ALL_STAR_HITTER_COUNT
      )
    );
  }

  function add(
    candidate: GMAllStarCandidate,
    method: "performance" | "team-representation"
  ): boolean {
    if (!canSelect(candidate)) {
      return false;
    }

    selections.push({
      playerId: candidate.playerId,
      playerName: candidate.playerName,
      teamId: candidate.teamId,
      league,
      position: candidate.position,
      role: candidate.role === "pitcher"
        ? "pitcher"
        : "reserve",
      selectionMethod: method,
      selectionDate,
      status: "selected",
    });

    selectedIds.add(candidate.playerId);
    represented.add(candidate.teamId);

    if (candidate.role === "pitcher") {
      pitcherCount++;
    } else {
      hitterCount++;
    }

    return true;
  }

  const remaining = [
    ...pool.reserveCandidates,
    ...pool.pitchingCandidates,
  ];

  // Reserve at least one selection for every team.
  // Address teams with fewer available candidates first.

  const unrepresented = [...teams]
    .filter(id => !represented.has(id))
    .sort((a, b) => {
      const countA = remaining.filter(
        row => row.teamId === a
      ).length;

      const countB = remaining.filter(
        row => row.teamId === b
      ).length;

      return countA - countB || a - b;
    });

  for (const teamId of unrepresented) {
    if (represented.has(teamId)) {
      continue;
    }

    const candidates = remaining
      .filter(
        row =>
          row.teamId === teamId &&
          canSelect(row)
      )
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.playerId - b.playerId
      );

    if (candidates.length > 0) {
      add(candidates[0], "team-representation");
    }
  }

  // Prioritize reserve coverage at each position.

  const reservePositions = [
    "C", "1B", "2B", "3B",
    "SS", "OF", "DH",
  ] as const;

  for (const position of reservePositions) {
    const alreadyCovered = selections.some(
      row =>
        row.role === "reserve" &&
        row.position === position
    );

    if (alreadyCovered) {
      continue;
    }

    const candidate = pool.reserveCandidates.find(
      row =>
        row.position === position &&
        canSelect(row)
    );

    if (candidate) {
      add(candidate, "performance");
    }
  }

  // Fill remaining hitter and pitcher positions.

  for (const candidate of pool.reserveCandidates) {
    add(candidate, "performance");
  }

  for (const candidate of pool.pitchingCandidates) {
    add(candidate, "performance");
  }

  const representedTeamIds = [...represented]
    .sort((a, b) => a - b);

  const unrepresentedTeamIds = [...teams]
    .filter(id => !represented.has(id))
    .sort((a, b) => a - b);

  if (pool.starters.length !== 9) {
    warnings.push(
      "Incomplete starting lineup."
    );
  }

  if (hitterCount !== GM_ALL_STAR_HITTER_COUNT) {
    warnings.push(
      "Insufficient eligible position players."
    );
  }

  if (pitcherCount !== GM_ALL_STAR_PITCHER_COUNT) {
    warnings.push(
      "Insufficient eligible pitchers."
    );
  }

  if (unrepresentedTeamIds.length > 0) {
    warnings.push(
      "One or more teams lack representation."
    );
  }

  return {
    league,
    selections,
    representedTeamIds,
    unrepresentedTeamIds,
    hitterCount,
    pitcherCount,
    complete:
      selections.length === GM_ALL_STAR_ROSTER_SIZE &&
      warnings.length === 0,
    warnings,
  };
}
