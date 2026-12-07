import type {
  GMAwardCandidate,
  GMAwardLeague,
  GMAwardPosition,
} from "./awardsTypes";

import type {
  GMSeasonBattingStats,
  GMSeasonPitchingStats,
} from "./accumulateSeasonStatistics";

import {
  evaluateAwardEligibility,
} from "./evaluateAwardEligibility";

export type GMMVPPlayerInput = {
  playerId: number;
  playerName: string;
  teamId: number;
  league: GMAwardLeague;
  position: GMAwardPosition | null;
  teamGames: number;
  batting: GMSeasonBattingStats | null;
  pitching: GMSeasonPitchingStats | null;
};

function ratio(
  numerator: number,
  denominator: number
): number | null {
  return denominator > 0
    ? numerator / denominator
    : null;
}

function validateCounts(values: number[]) {
  for (const value of values) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error("Invalid MVP performance statistics.");
    }
  }
}

export function evaluateMVPPlayer(
  input: GMMVPPlayerInput
): GMAwardCandidate {
  const b = input.batting;
  const p = input.pitching;

  if (
    !Number.isSafeInteger(input.playerId) ||
    input.playerId <= 0 ||
    !Number.isSafeInteger(input.teamId) ||
    input.teamId <= 0 ||
    !input.playerName.trim()
  ) {
    throw new Error("Invalid MVP candidate identity.");
  }

  for (const row of [b, p]) {
    if (
      row &&
      (
        row.playerId !== input.playerId ||
        row.teamId !== input.teamId
      )
    ) {
      throw new Error("MVP statistics ownership mismatch.");
    }
  }

  if (b) {
    validateCounts([
      b.games,
      b.plateAppearances,
      b.atBats,
      b.hits,
      b.homeRuns,
      b.walks,
      b.hitByPitch,
      b.totalBases,
      b.runs,
      b.runsBattedIn,
    ]);

    if (
      b.hits > b.atBats ||
      b.atBats > b.plateAppearances ||
      b.homeRuns > b.hits ||
      b.totalBases < b.hits ||
      b.totalBases > b.hits * 4 ||
      b.atBats + b.walks + b.hitByPitch >
        b.plateAppearances
    ) {
      throw new Error("Inconsistent MVP batting statistics.");
    }
  }

  if (p) {
    validateCounts([
      p.games,
      p.outsRecorded,
      p.battersFaced,
      p.runsAllowed,
      p.hitsAllowed,
      p.walksAllowed,
      p.strikeouts,
      p.homeRunsAllowed,
      p.hitBatters,
    ]);

    if (
      p.strikeouts > p.outsRecorded ||
      p.homeRunsAllowed > p.hitsAllowed
    ) {
      throw new Error("Inconsistent MVP pitching statistics.");
    }
  }

  const pa = b?.plateAppearances ?? 0;
  const outs = p?.outsRecorded ?? 0;

  const eligibility = evaluateAwardEligibility({
    awardType: "mvp",
    position: input.position,
    teamGames: input.teamGames,
    gamesPlayed: Math.max(
      b?.games ?? 0,
      p?.games ?? 0
    ),
    plateAppearances: pa,
    pitchingOuts: outs,
    defensiveInnings: null,
    defensiveDataAvailable: false,
    rookieEligibility: "unknown",
  });

  const average = b
    ? ratio(b.hits, b.atBats)
    : null;

  const slugging = b
    ? ratio(b.totalBases, b.atBats)
    : null;

  const whip = p
    ? ratio(
        (p.hitsAllowed + p.walksAllowed) * 3,
        outs
      )
    : null;

  const runsAllowedPerNine = p
    ? ratio(p.runsAllowed * 27, outs)
    : null;

  // Approximate offensive contribution relative
  // to a provisional replacement-level baseline.
  const battingContribution = b
    ? Math.max(
        0,
        b.hits * 0.45 +
        (b.totalBases - b.hits) * 0.32 +
        (b.walks + b.hitByPitch) * 0.32 -
        pa * 0.12
      )
    : 0;

  // Approximate pitching contribution using
  // workload, run prevention and strikeouts.
  const pitchingContribution = p
    ? Math.max(
        0,
        (outs / 27) * 5.5 -
        p.runsAllowed +
        p.strikeouts * 0.035 -
        p.walksAllowed * 0.025
      )
    : 0;

  const score = eligibility.eligible
    ? Math.round(
        (battingContribution +
          pitchingContribution) * 10000
      ) / 10000
    : 0;

  return {
    playerId: input.playerId,
    playerName: input.playerName,
    teamId: input.teamId,
    league: input.league,
    awardType: "mvp",
    position: null,
    score,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    statistics: {
      plateAppearances: b ? pa : null,
      battingAverage: average,
      sluggingPercentage: slugging,
      hits: b?.hits ?? null,
      homeRuns: b?.homeRuns ?? null,
      runs: b?.runs ?? null,
      runsBattedIn: b?.runsBattedIn ?? null,
      pitchingOuts: p ? outs : null,
      inningsPitched: p ? outs / 3 : null,
      strikeouts: p?.strikeouts ?? null,
      whip,
      runsAllowedPerNine,
      battingContribution,
      pitchingContribution,
      war: null,
      era: null,
      defensiveValue: null,
    },
  };
}

export function rankMVPCandidates(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague
): GMAwardCandidate[] {
  const candidates = players
    .filter(player => player.league === league)
    .map(evaluateMVPPlayer);

  const seen = new Set<number>();

  for (const candidate of candidates) {
    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate MVP candidate.");
    }

    seen.add(candidate.playerId);
  }

  return candidates
    .filter(candidate => candidate.eligible)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.playerId - b.playerId
    );
}
