import type {
  GMWaiverTeamStanding,
} from "./waiverPriorityTypes";

import {
  evaluateWaiverTeamStanding,
} from "./evaluateWaiverTeamStanding";

export function compareWaiverWinningPercentages(
  first: GMWaiverTeamStanding,
  second: GMWaiverTeamStanding
): -1 | 0 | 1 {
  const a = evaluateWaiverTeamStanding(first);
  const b = evaluateWaiverTeamStanding(second);

  if (a.season !== b.season) {
    throw new Error(
      "Cannot compare standings from different seasons."
    );
  }

  if (!a.hasPlayedGames || !b.hasPlayedGames) {
    throw new Error(
      "Cannot compare standings without played games."
    );
  }

  const left =
    BigInt(a.wins) * BigInt(b.gamesPlayed);

  const right =
    BigInt(b.wins) * BigInt(a.gamesPlayed);

  if (left < right) {
    return -1;
  }

  if (left > right) {
    return 1;
  }

  return 0;
}
