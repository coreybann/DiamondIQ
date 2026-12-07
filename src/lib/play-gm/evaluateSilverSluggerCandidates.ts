import type {
  GMAwardCandidate,
  GMAwardLeague,
  GMAwardPosition,
} from "./awardsTypes";

import {
  evaluateMVPPlayer,
  type GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  evaluateAwardEligibility,
} from "./evaluateAwardEligibility";

export const GM_SILVER_SLUGGER_POSITIONS = [
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "OF",
  "DH",
  "UTIL",
] as const;

export function getSilverSluggerPosition(
  position: GMAwardPosition | null
): GMAwardPosition | null {
  if (
    position === "LF" ||
    position === "CF" ||
    position === "RF"
  ) {
    return "OF";
  }

  if (position === "P") {
    return null;
  }

  return position;
}

export function evaluateSilverSluggerPlayer(
  input: GMMVPPlayerInput
): GMAwardCandidate {
  const validated = evaluateMVPPlayer({
    ...input,
    pitching: null,
  });

  const b = input.batting;

  const position = getSilverSluggerPosition(
    input.position
  );

  const eligibility = evaluateAwardEligibility({
    awardType: "silver-slugger",
    position,
    teamGames: input.teamGames,
    gamesPlayed: b?.games ?? 0,
    plateAppearances: b?.plateAppearances ?? 0,
    pitchingOuts: 0,
    defensiveInnings: null,
    defensiveDataAvailable: false,
    rookieEligibility: "unknown",
  });

  const average =
    b && b.atBats > 0
      ? b.hits / b.atBats
      : null;

  const slugging =
    b && b.atBats > 0
      ? b.totalBases / b.atBats
      : null;

  const walkPercentage =
    b && b.plateAppearances > 0
      ? b.walks / b.plateAppearances
      : null;

  const isolatedPower =
    average !== null && slugging !== null
      ? slugging - average
      : null;

  const offensiveContribution =
    validated.statistics.battingContribution ?? 0;

  // Provisional offensive award scoring.
  // Combine production, efficiency and workload.

  const efficiencyValue =
    (average ?? 0) * 35 +
    (slugging ?? 0) * 45 +
    (walkPercentage ?? 0) * 20;

  const workloadValue =
    (b?.plateAppearances ?? 0) * 0.015;

  const score = eligibility.eligible
    ? Math.round(
        (
          offensiveContribution +
          efficiencyValue +
          workloadValue
        ) * 10000
      ) / 10000
    : 0;

  return {
    ...validated,
    awardType: "silver-slugger",
    position,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    score,
    statistics: {
      games: b?.games ?? null,
      plateAppearances: b?.plateAppearances ?? null,
      atBats: b?.atBats ?? null,
      hits: b?.hits ?? null,
      homeRuns: b?.homeRuns ?? null,
      runsBattedIn: b?.runsBattedIn ?? null,
      runs: b?.runs ?? null,
      walks: b?.walks ?? null,
      battingAverage: average,
      sluggingPercentage: slugging,
      isolatedPower,
      walkPercentage,
      onBasePercentage: null,
      ops: null,
      offensiveContribution,
      efficiencyValue,
      workloadValue,
    },
  };
}

export function rankSilverSluggerCandidates(
  players: readonly GMMVPPlayerInput[],
  league: GMAwardLeague,
  position: GMAwardPosition
): GMAwardCandidate[] {
  const group = getSilverSluggerPosition(position);

  if (group === null) {
    return [];
  }

  const candidates = players
    .filter(player =>
      player.league === league &&
      getSilverSluggerPosition(player.position) === group
    )
    .map(evaluateSilverSluggerPlayer);

  const seen = new Set<number>();

  for (const candidate of candidates) {
    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate Silver Slugger candidate.");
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
