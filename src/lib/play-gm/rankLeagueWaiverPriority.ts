import type {
  GMWaiverTeamStanding,
  GMWaiverPriorityResult,
} from "./waiverPriorityTypes";

import {
  evaluateWaiverTeamStanding,
} from "./evaluateWaiverTeamStanding";

import {
  selectWaiverPrioritySeason,
} from "./selectWaiverPrioritySeason";

export function rankLeagueWaiverPriority(
  teamIds: readonly number[],
  standings: readonly GMWaiverTeamStanding[],
  currentDate: string,
  currentSeason: number,
  regularSeasonOpeningDate: string
): GMWaiverPriorityResult {
  const selection = selectWaiverPrioritySeason(
    currentDate,
    currentSeason,
    regularSeasonOpeningDate
  );

  const uniqueTeamIds = new Set(teamIds);

  if (
    teamIds.length !== 30 ||
    uniqueTeamIds.size !== 30 ||
    teamIds.some(
      id => !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error(
      "Waiver priority requires 30 unique MLB organizations."
    );
  }

  const standingMap = new Map<
    string,
    ReturnType<typeof evaluateWaiverTeamStanding>
  >();

  for (const standing of standings) {
    const evaluated = evaluateWaiverTeamStanding(
      standing
    );

    if (!uniqueTeamIds.has(standing.teamId)) {
      throw new Error("Unknown organization in waiver standings.");
    }

    const key =
      `${standing.season}:${standing.teamId}`;

    if (standingMap.has(key)) {
      throw new Error("Duplicate organization standings.");
    }

    standingMap.set(key, evaluated);
  }

  const rankings = teamIds.map(teamId => {
    const reference = standingMap.get(
      `${selection.referenceSeason}:${teamId}`
    );

    if (
      !reference ||
      reference.winningPercentage === null
    ) {
      throw new Error(
        `Missing reference standings for organization ${teamId}.`
      );
    }

    const previous = standingMap.get(
      `${selection.tiebreakerSeason}:${teamId}`
    );

    return {
      teamId,
      season: selection.referenceSeason,
      wins: reference.wins,
      losses: reference.losses,
      winningPercentage: reference.winningPercentage,
      previousSeasonWinningPercentage:
        previous?.winningPercentage ?? null,
    };
  });

  rankings.sort((a, b) => {
    const difference =
      a.winningPercentage - b.winningPercentage;

    if (difference !== 0) {
      return difference;
    }

    const previousA =
      a.previousSeasonWinningPercentage;

    const previousB =
      b.previousSeasonWinningPercentage;

    if (
      previousA !== null &&
      previousB !== null &&
      previousA !== previousB
    ) {
      return previousA - previousB;
    }

    return a.teamId - b.teamId;
  });

  return {
    currentDate,
    referenceSeason: selection.referenceSeason,
    referencePeriod: selection.referencePeriod,
    rankings: rankings.map((entry, index) => ({
      ...entry,
      priority: index + 1,
    })),
  };
}
