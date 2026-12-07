export type SuperTwoCandidate = {
  playerId: number;
  majorLeagueServiceDays: number;
  priorSeasonServiceDays: number;
};

export function evaluateSuperTwoEligibility(
  candidates: readonly SuperTwoCandidate[]
) {
  const ids = new Set<number>();

  for (const player of candidates) {
    if (
      !Number.isSafeInteger(player.playerId) ||
      player.playerId <= 0 ||
      ids.has(player.playerId) ||
      !Number.isSafeInteger(player.majorLeagueServiceDays) ||
      player.majorLeagueServiceDays < 0 ||
      !Number.isSafeInteger(player.priorSeasonServiceDays) ||
      player.priorSeasonServiceDays < 0 ||
      player.priorSeasonServiceDays > 172 ||
      player.priorSeasonServiceDays >
        player.majorLeagueServiceDays
    ) {
      throw new Error("Invalid Super Two candidate.");
    }

    ids.add(player.playerId);
  }

  const eligible = candidates
    .filter(player =>
      player.majorLeagueServiceDays >= 344 &&
      player.majorLeagueServiceDays < 516 &&
      player.priorSeasonServiceDays >= 86
    )
    .sort((a, b) =>
      b.majorLeagueServiceDays -
      a.majorLeagueServiceDays ||
      a.playerId - b.playerId
    );

  const qualifyingCount = Math.ceil(
    eligible.length * 0.22
  );

  const cutoffServiceDays =
    qualifyingCount > 0
      ? eligible[qualifyingCount - 1].majorLeagueServiceDays
      : null;

  const qualifyingPlayerIds = eligible
    .filter(player =>
      cutoffServiceDays !== null &&
      player.majorLeagueServiceDays >= cutoffServiceDays
    )
    .map(player => player.playerId);

  return {
    candidateCount: eligible.length,
    cutoffServiceDays,
    qualifyingPlayerIds,
  };
}
