import type {
  GMWaiverTeamStanding,
} from "./waiverPriorityTypes";

import { getMLBTeamLeague } from "./getMLBTeamLeague";
import { evaluateWaiverTeamStanding } from "./evaluateWaiverTeamStanding";
import { compareWaiverWinningPercentages } from "./compareWaiverWinningPercentages";

export type GMWaiverClaimPriorityComparison = {
  preferredTeamId: number | null;
  comparison: -1 | 0 | 1;
  reason:
    | "reference-season"
    | "historical-season"
    | "unresolved-tie";
  decidingSeason: number | null;
};

export function compareWaiverClaimPriority(
  originatingTeamId: number,
  firstTeamId: number,
  secondTeamId: number,
  referenceSeason: number,
  standings: readonly GMWaiverTeamStanding[]
): GMWaiverClaimPriorityComparison {
  getMLBTeamLeague(originatingTeamId);
  getMLBTeamLeague(firstTeamId);
  getMLBTeamLeague(secondTeamId);

  if (firstTeamId === secondTeamId) {
    throw new Error("Claiming organizations must be different.");
  }

  if (
    firstTeamId === originatingTeamId ||
    secondTeamId === originatingTeamId
  ) {
    throw new Error(
      "Originating organization cannot claim its own player."
    );
  }

  if (
    !Number.isInteger(referenceSeason) ||
    referenceSeason < 1876 ||
    referenceSeason > 9999
  ) {
    throw new Error("Invalid waiver reference season.");
  }

  const records = new Map<string, GMWaiverTeamStanding>();

  for (const standing of standings) {
    evaluateWaiverTeamStanding(standing);

    const key = `${standing.season}:${standing.teamId}`;

    if (records.has(key)) {
      throw new Error("Duplicate organization standings.");
    }

    records.set(key, standing);
  }

  function result(
    comparison: -1 | 0 | 1,
    reason: GMWaiverClaimPriorityComparison["reason"],
    decidingSeason: number | null
  ): GMWaiverClaimPriorityComparison {
    return {
      preferredTeamId:
        comparison === -1
          ? firstTeamId
          : comparison === 1
            ? secondTeamId
            : null,
      comparison,
      reason,
      decidingSeason,
    };
  }

  const first = records.get(
    `${referenceSeason}:${firstTeamId}`
  );

  const second = records.get(
    `${referenceSeason}:${secondTeamId}`
  );

  if (!first || !second) {
    throw new Error("Missing reference season standings.");
  }

  const primary =
    compareWaiverWinningPercentages(first, second);

  if (primary !== 0) {
    return result(
      primary,
      "reference-season",
      referenceSeason
    );
  }

  for (
    let season = referenceSeason - 1;
    season >= 1876;
    season--
  ) {
    const historicalFirst = records.get(
      `${season}:${firstTeamId}`
    );

    const historicalSecond = records.get(
      `${season}:${secondTeamId}`
    );

    if (!historicalFirst || !historicalSecond) {
      break;
    }

    if (
      historicalFirst.wins + historicalFirst.losses === 0 ||
      historicalSecond.wins + historicalSecond.losses === 0
    ) {
      break;
    }

    const comparison = compareWaiverWinningPercentages(
      historicalFirst,
      historicalSecond
    );

    if (comparison !== 0) {
      return result(
        comparison,
        "historical-season",
        season
      );
    }
  }

  return result(0, "unresolved-tie", null);
}
