import type {
  GMWaiverTeamStanding,
} from "./waiverPriorityTypes";

export function evaluateWaiverTeamStanding(
  standing: GMWaiverTeamStanding
) {
  if (
    !Number.isSafeInteger(standing.teamId) ||
    standing.teamId <= 0
  ) {
    throw new Error("Invalid standings organization ID.");
  }

  if (
    !Number.isInteger(standing.season) ||
    standing.season < 1876 ||
    standing.season > 9999
  ) {
    throw new Error("Invalid standings season.");
  }

  if (
    !Number.isSafeInteger(standing.wins) ||
    standing.wins < 0
  ) {
    throw new Error("Invalid standings win total.");
  }

  if (
    !Number.isSafeInteger(standing.losses) ||
    standing.losses < 0
  ) {
    throw new Error("Invalid standings loss total.");
  }

  const gamesPlayed =
    standing.wins + standing.losses;

  if (!Number.isSafeInteger(gamesPlayed)) {
    throw new Error("Invalid standings games played.");
  }

  const winningPercentage =
    gamesPlayed > 0
      ? standing.wins / gamesPlayed
      : null;

  return {
    teamId: standing.teamId,
    season: standing.season,
    wins: standing.wins,
    losses: standing.losses,
    gamesPlayed,
    winningPercentage,
    hasPlayedGames: gamesPlayed > 0,
  };
}
