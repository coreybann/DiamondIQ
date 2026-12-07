import type {
  GMAwardLeague,
  GMAwardPosition,
  GMAllStarSelection,
} from "./awardsTypes";

import {
  evaluateMVPPlayer,
  type GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  evaluateCyYoungPlayer,
} from "./evaluateCyYoungCandidates";

export const GM_ALL_STAR_STARTER_POSITIONS = [
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "OF",
  "DH",
] as const;

export type GMAllStarCandidate = {
  playerId: number;
  playerName: string;
  teamId: number;
  league: GMAwardLeague;
  position: GMAwardPosition;
  role: "hitter" | "pitcher";
  score: number;
};

export type GMAllStarSelectionPool = {
  starters: GMAllStarSelection[];
  reserveCandidates: GMAllStarCandidate[];
  pitchingCandidates: GMAllStarCandidate[];
};

function normalizePosition(
  position: GMAwardPosition | null
): GMAwardPosition | null {
  if (
    position === "LF" ||
    position === "CF" ||
    position === "RF"
  ) {
    return "OF";
  }

  return position;
}

function compareCandidates(
  a: GMAllStarCandidate,
  b: GMAllStarCandidate
): number {
  return (
    b.score - a.score ||
    a.playerId - b.playerId
  );
}

export function evaluateAllStarCandidates(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague
): GMAllStarCandidate[] {
  const candidates: GMAllStarCandidate[] = [];
  const seen = new Set<number>();

  for (const player of players) {
    if (player.league !== league) {
      continue;
    }

    if (seen.has(player.playerId)) {
      throw new Error("Duplicate All-Star candidate.");
    }

    seen.add(player.playerId);

    const performance = evaluateMVPPlayer(player);

    if (player.teamGames <= 0) {
      continue;
    }

    const position = normalizePosition(
      player.position
    );

    const identity = {
      playerId: player.playerId,
      playerName: player.playerName,
      teamId: player.teamId,
      league: player.league,
    };

    const b = player.batting;

    if (
      b &&
      b.games > 0 &&
      position !== null &&
      position !== "P" &&
      b.plateAppearances >=
        Math.ceil(player.teamGames * 1.5)
    ) {
      const contribution =
        performance.statistics.battingContribution ?? 0;

      const average =
        performance.statistics.battingAverage ?? 0;

      const slugging =
        performance.statistics.sluggingPercentage ?? 0;

      const score =
        contribution +
        average * 20 +
        slugging * 25;

      candidates.push({
        ...identity,
        position,
        role: "hitter",
        score,
      });
    }

    const p = player.pitching;

    if (
      p &&
      p.games > 0 &&
      p.outsRecorded >=
        Math.ceil(player.teamGames * 0.75)
    ) {
      const pitching = evaluateCyYoungPlayer(
        player
      );

      if (pitching.eligible) {
        candidates.push({
          ...identity,
          position: "P",
          role: "pitcher",
          score: pitching.score,
        });
      }
    }
  }

  return candidates.sort(compareCandidates);
}

export function selectAllStarPlayers(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague,
  selectionDate: string
): GMAllStarSelectionPool {
  const date = new Date(selectionDate);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !==
      selectionDate
  ) {
    throw new Error("Invalid All-Star selection date.");
  }

  const candidates = evaluateAllStarCandidates(
    players,
    league
  );

  const hitters = candidates.filter(
    candidate => candidate.role === "hitter"
  );

  const pitchingCandidates = candidates.filter(
    candidate => candidate.role === "pitcher"
  );

  const starters: GMAllStarSelection[] = [];
  const selectedIds = new Set<number>();

  for (const position of GM_ALL_STAR_STARTER_POSITIONS) {
    const count = position === "OF" ? 3 : 1;

    const selected = hitters
      .filter(candidate =>
        candidate.position === position &&
        !selectedIds.has(candidate.playerId)
      )
      .slice(0, count);

    for (const candidate of selected) {
      selectedIds.add(candidate.playerId);

      starters.push({
        playerId: candidate.playerId,
        playerName: candidate.playerName,
        teamId: candidate.teamId,
        league,
        position,
        role: "starter",
        selectionMethod: "performance",
        selectionDate,
        status: "selected",
      });
    }
  }

  return {
    starters,
    reserveCandidates: hitters.filter(
      candidate =>
        !selectedIds.has(candidate.playerId)
    ),
    pitchingCandidates,
  };
}
