import type {
  GMAwardLeague,
  GMLeagueLeader,
  GMLeagueLeaderCategory,
} from "./awardsTypes";

import {
  evaluateMVPPlayer,
  type GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  getStatisticalQualification,
} from "./evaluateAwardEligibility";

export const GM_SUPPORTED_LEADER_CATEGORIES = [
  "batting-average",
  "home-runs",
  "runs-batted-in",
  "hits",
  "runs",
  "slugging-percentage",
  "strikeouts",
  "innings-pitched",
  "whip",
] as const satisfies readonly GMLeagueLeaderCategory[];

export const GM_UNAVAILABLE_LEADER_CATEGORIES = [
  "on-base-percentage",
  "ops",
  "era",
  "wins",
  "saves",
] as const satisfies readonly GMLeagueLeaderCategory[];

export function calculateLeagueLeaders(
  players: readonly GMMVPPlayerInput[],
  season: number,
  league: GMAwardLeague,
  category: GMLeagueLeaderCategory,
  limit = 10
): GMLeagueLeader[] {
  if (
    !Number.isSafeInteger(season) ||
    season <= 0 ||
    !Number.isSafeInteger(limit) ||
    limit <= 0
  ) {
    throw new Error("Invalid leaderboard parameters.");
  }

  if (
    !GM_SUPPORTED_LEADER_CATEGORIES.some(
      supported => supported === category
    )
  ) {
    return [];
  }

  const rows: GMLeagueLeader[] = [];
  const seen = new Set<number>();

  for (const player of players) {
    if (player.league !== league) {
      continue;
    }

    if (seen.has(player.playerId)) {
      throw new Error("Duplicate leaderboard player.");
    }

    seen.add(player.playerId);

    evaluateMVPPlayer(player);

    const b = player.batting;
    const p = player.pitching;

    const qualification =
      getStatisticalQualification(
        player.teamGames,
        b?.plateAppearances ?? 0,
        p?.outsRecorded ?? 0
      );

    let value: number | null = null;

    if (player.teamGames === 0) {
      continue;
    }

    switch (category) {
      case "batting-average":
        if (
          b &&
          b.games > 0 &&
          b.atBats > 0 &&
          qualification.qualifiedHitter
        ) {
          value = b.hits / b.atBats;
        }
        break;

      case "home-runs":
        value = b && b.games > 0
          ? b.homeRuns : null;
        break;

      case "runs-batted-in":
        value = b && b.games > 0
          ? b.runsBattedIn : null;
        break;

      case "hits":
        value = b && b.games > 0
          ? b.hits : null;
        break;

      case "runs":
        value = b && b.games > 0
          ? b.runs : null;
        break;

      case "slugging-percentage":
        if (
          b &&
          b.games > 0 &&
          b.atBats > 0 &&
          qualification.qualifiedHitter
        ) {
          value = b.totalBases / b.atBats;
        }
        break;

      case "strikeouts":
        value = p && p.games > 0
          ? p.strikeouts : null;
        break;

      case "innings-pitched":
        value = p && p.games > 0
          ? p.outsRecorded / 3 : null;
        break;

      case "whip":
        if (
          p &&
          p.games > 0 &&
          p.outsRecorded > 0 &&
          qualification.qualifiedPitcher
        ) {
          value =
            (p.hitsAllowed + p.walksAllowed) *
            3 / p.outsRecorded;
        }
        break;
    }

    if (value === null) {
      continue;
    }

    rows.push({
      season,
      league,
      category,
      playerId: player.playerId,
      playerName: player.playerName,
      teamId: player.teamId,
      value,
      rank: 0,
    });
  }

  rows.sort((a, b) =>
    (
      category === "whip"
        ? a.value - b.value
        : b.value - a.value
    ) ||
    a.playerId - b.playerId
  );

  for (let i = 0; i < rows.length; i++) {
    rows[i].rank =
      i > 0 &&
      rows[i].value === rows[i - 1].value
        ? rows[i - 1].rank
        : i + 1;
  }

  // Preserve ties at the leaderboard cutoff.
  return rows.filter(row => row.rank <= limit);
}

export function calculateAllLeagueLeaders(
  players: readonly GMMVPPlayerInput[],
  season: number,
  limit = 10
): GMLeagueLeader[] {
  const leagues: GMAwardLeague[] = ["AL", "NL"];

  return leagues.flatMap(league =>
    GM_SUPPORTED_LEADER_CATEGORIES.flatMap(
      category =>
        calculateLeagueLeaders(
          players,
          season,
          league,
          category,
          limit
        )
    )
  );
}
