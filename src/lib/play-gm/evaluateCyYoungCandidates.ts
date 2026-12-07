import type {
  GMAwardCandidate,
  GMAwardLeague,
} from "./awardsTypes";

import type {
  GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  evaluateMVPPlayer,
} from "./evaluateMVPCandidates";

import {
  evaluateAwardEligibility,
} from "./evaluateAwardEligibility";

export function evaluateCyYoungPlayer(
  input: GMMVPPlayerInput
): GMAwardCandidate {
  const validated = evaluateMVPPlayer({
    ...input,
    batting: null,
  });

  const p = input.pitching;
  const outs = p?.outsRecorded ?? 0;

  const eligibility = evaluateAwardEligibility({
    awardType: "cy-young",
    position: "P",
    teamGames: input.teamGames,
    gamesPlayed: p?.games ?? 0,
    plateAppearances: 0,
    pitchingOuts: outs,
    defensiveInnings: null,
    defensiveDataAvailable: false,
    rookieEligibility: "unknown",
  });

  const innings = outs / 3;

  const runsAllowedPerNine =
    p && outs > 0
      ? p.runsAllowed * 27 / outs
      : null;

  const strikeoutsPerNine =
    p && outs > 0
      ? p.strikeouts * 27 / outs
      : null;

  const walksPerNine =
    p && outs > 0
      ? p.walksAllowed * 27 / outs
      : null;

  const homeRunsPerNine =
    p && outs > 0
      ? p.homeRunsAllowed * 27 / outs
      : null;

  const whip =
    p && outs > 0
      ? (p.hitsAllowed + p.walksAllowed) * 3 / outs
      : null;

  const strikeoutPercentage =
    p && p.battersFaced > 0
      ? p.strikeouts / p.battersFaced
      : null;

  const walkPercentage =
    p && p.battersFaced > 0
      ? p.walksAllowed / p.battersFaced
      : null;

  // Provisional simulated pitching award model.
  // Run prevention is the primary component.

  const runPrevention = p
    ? innings / 9 * 5.5 - p.runsAllowed
    : 0;

  const workloadValue = innings * 0.12;

  const dominanceValue = p
    ? p.strikeouts * 0.08 -
      p.walksAllowed * 0.08 -
      p.homeRunsAllowed * 0.15
    : 0;

  const baserunnerValue = p
    ? (innings * 1.4 -
        p.hitsAllowed -
        p.walksAllowed) * 0.12
    : 0;

  const score = eligibility.eligible
    ? Math.round(
        (
          runPrevention +
          workloadValue +
          dominanceValue +
          baserunnerValue
        ) * 10000
      ) / 10000
    : 0;

  return {
    ...validated,
    awardType: "cy-young",
    position: null,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    score,
    statistics: {
      games: p?.games ?? null,
      pitchingOuts: p ? outs : null,
      inningsPitched: p ? innings : null,
      battersFaced: p?.battersFaced ?? null,
      hitsAllowed: p?.hitsAllowed ?? null,
      runsAllowed: p?.runsAllowed ?? null,
      strikeouts: p?.strikeouts ?? null,
      walksAllowed: p?.walksAllowed ?? null,
      homeRunsAllowed: p?.homeRunsAllowed ?? null,
      runsAllowedPerNine,
      strikeoutsPerNine,
      walksPerNine,
      homeRunsPerNine,
      strikeoutPercentage,
      walkPercentage,
      whip,
      runPrevention,
      workloadValue,
      dominanceValue,
      baserunnerValue,
      era: null,
      wins: null,
      saves: null,
      war: null,
    },
  };
}

export function rankCyYoungCandidates(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague
): GMAwardCandidate[] {
  const candidates = players
    .filter(player => player.league === league)
    .map(evaluateCyYoungPlayer);

  const seen = new Set<number>();

  for (const candidate of candidates) {
    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate Cy Young candidate.");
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
