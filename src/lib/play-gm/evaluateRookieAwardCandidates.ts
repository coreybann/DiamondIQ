import type {
  GMAwardCandidate,
  GMAwardLeague,
} from "./awardsTypes";

import {
  evaluateMVPPlayer,
  type GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  determineRookieEligibility,
  evaluateAwardEligibility,
} from "./evaluateAwardEligibility";

export type GMRookieAwardInput =
  GMMVPPlayerInput & {
    priorAtBats: number | null;
    priorPitchingOuts: number | null;
    priorActiveRosterDays: number | null;
  };

export function evaluateRookieAwardPlayer(
  input: GMRookieAwardInput
): GMAwardCandidate {
  const validated = evaluateMVPPlayer(input);

  const rookieEligibility =
    determineRookieEligibility(
      input.priorAtBats,
      input.priorPitchingOuts,
      input.priorActiveRosterDays
    );

  const eligibility = evaluateAwardEligibility({
    awardType: "rookie-of-the-year",
    position: input.position,
    teamGames: input.teamGames,
    gamesPlayed: Math.max(
      input.batting?.games ?? 0,
      input.pitching?.games ?? 0
    ),
    plateAppearances:
      input.batting?.plateAppearances ?? 0,
    pitchingOuts:
      input.pitching?.outsRecorded ?? 0,
    defensiveInnings: null,
    defensiveDataAvailable: false,
    rookieEligibility,
  });

  // Reuse the underlying performance contributions
  // rather than the MVP participation threshold.

  const battingContribution =
    validated.statistics.battingContribution ?? 0;

  const pitchingContribution =
    validated.statistics.pitchingContribution ?? 0;

  const score = eligibility.eligible
    ? Math.round(
        (battingContribution +
          pitchingContribution) * 10000
      ) / 10000
    : 0;

  return {
    ...validated,
    awardType: "rookie-of-the-year",
    position: null,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    score,
    statistics: {
      ...validated.statistics,
      priorAtBats: input.priorAtBats,
      priorPitchingOuts: input.priorPitchingOuts,
      priorActiveRosterDays:
        input.priorActiveRosterDays,
    },
  };
}

export function rankRookieAwardCandidates(
  players: readonly GMRookieAwardInput[],
  league: GMAwardLeague
): GMAwardCandidate[] {
  const candidates = players
    .filter(player => player.league === league)
    .map(evaluateRookieAwardPlayer);

  const seen = new Set<number>();

  for (const candidate of candidates) {
    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate rookie award candidate.");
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
