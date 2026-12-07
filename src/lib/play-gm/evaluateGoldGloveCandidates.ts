import type {
  GMAwardCandidate,
  GMAwardLeague,
  GMAwardPosition,
} from "./awardsTypes";

import {
  evaluateAwardEligibility,
} from "./evaluateAwardEligibility";

export const GM_GOLD_GLOVE_POSITIONS = [
  "P",
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "LF",
  "CF",
  "RF",
] as const;

export type GMGoldGloveInput = {
  playerId: number;
  playerName: string;
  teamId: number;
  league: GMAwardLeague;
  position: GMAwardPosition | null;
  teamGames: number;
  gamesPlayed: number;
  defensiveInnings: number | null;
  putouts: number | null;
  assists: number | null;
  errors: number | null;
  defensiveRunsSaved: number | null;
  outsAboveAverage: number | null;
};

export function evaluateGoldGlovePlayer(
  input: GMGoldGloveInput
): GMAwardCandidate {
  if (
    !Number.isSafeInteger(input.playerId) ||
    input.playerId <= 0 ||
    !Number.isSafeInteger(input.teamId) ||
    input.teamId <= 0 ||
    !input.playerName.trim()
  ) {
    throw new Error("Invalid Gold Glove candidate identity.");
  }

  for (const value of [
    input.putouts,
    input.assists,
    input.errors,
  ]) {
    if (
      value !== null &&
      (!Number.isSafeInteger(value) || value < 0)
    ) {
      throw new Error("Invalid defensive statistics.");
    }
  }

  for (const value of [
    input.defensiveRunsSaved,
    input.outsAboveAverage,
  ]) {
    if (
      value !== null &&
      !Number.isFinite(value)
    ) {
      throw new Error("Invalid defensive performance metric.");
    }
  }

  const positionSupported =
    GM_GOLD_GLOVE_POSITIONS.some(
      position => position === input.position
    );

  const defensiveDataAvailable =
    input.defensiveRunsSaved !== null ||
    input.outsAboveAverage !== null;

  const eligibility = evaluateAwardEligibility({
    awardType: "gold-glove",
    position: positionSupported
      ? input.position
      : null,
    teamGames: input.teamGames,
    gamesPlayed: input.gamesPlayed,
    plateAppearances: 0,
    pitchingOuts: 0,
    defensiveInnings: input.defensiveInnings,
    defensiveDataAvailable,
    rookieEligibility: "unknown",
  });

  const totalChances =
    input.putouts !== null &&
    input.assists !== null &&
    input.errors !== null
      ? input.putouts +
        input.assists +
        input.errors
      : null;

  const fieldingPercentage =
    totalChances !== null &&
    totalChances > 0 &&
    input.errors !== null
      ? (totalChances - input.errors) /
        totalChances
      : null;

  // Provisional defensive value scoring.
  // Avoid treating missing metrics as zero.
  // DRS is preferred when available.

  const defensiveValue =
    input.defensiveRunsSaved ??
    (
      input.outsAboveAverage !== null
        ? input.outsAboveAverage * 0.75
        : null
    );

  const score =
    eligibility.eligible &&
    defensiveValue !== null
      ? Math.round(defensiveValue * 10000) / 10000
      : 0;

  return {
    playerId: input.playerId,
    playerName: input.playerName,
    teamId: input.teamId,
    league: input.league,
    awardType: "gold-glove",
    position: input.position,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    score,
    statistics: {
      games: input.gamesPlayed,
      defensiveInnings: input.defensiveInnings,
      putouts: input.putouts,
      assists: input.assists,
      errors: input.errors,
      totalChances,
      fieldingPercentage,
      defensiveRunsSaved:
        input.defensiveRunsSaved,
      outsAboveAverage:
        input.outsAboveAverage,
      defensiveValue,
    },
  };
}

export function rankGoldGloveCandidates(
  players: readonly GMGoldGloveInput[],
  league: GMAwardLeague,
  position: GMAwardPosition
): GMAwardCandidate[] {
  const candidates = players
    .filter(player =>
      player.league === league &&
      player.position === position
    )
    .map(evaluateGoldGlovePlayer);

  const seen = new Set<number>();

  for (const candidate of candidates) {
    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate Gold Glove candidate.");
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
