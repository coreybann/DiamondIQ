import type {
  GMWaiverTeamStanding,
} from "./waiverPriorityTypes";

import { getMLBTeamLeague } from "./getMLBTeamLeague";
import { compareWaiverClaimPriority } from "./compareWaiverClaimPriority";

export type GMWaiverClaimSelection = {
  status: "no-claims" | "winner" | "unresolved-tie";
  winningTeamId: number | null;
  claimingTeamIds: number[];
  highestPriorityTeamIds: number[];
};

export function selectWinningWaiverClaim(
  originatingTeamId: number,
  claimingTeamIds: readonly number[],
  referenceSeason: number,
  standings: readonly GMWaiverTeamStanding[],
  restrictedTeamIds: readonly number[] = []
): GMWaiverClaimSelection {
  getMLBTeamLeague(originatingTeamId);

  if (
    !Number.isInteger(referenceSeason) ||
    referenceSeason < 1876 ||
    referenceSeason > 9999
  ) {
    throw new Error("Invalid waiver reference season.");
  }

  const ids = [...claimingTeamIds].sort((a, b) => a - b);

  if (new Set(ids).size !== ids.length) {
    throw new Error("Duplicate claiming organizations.");
  }

  for (const teamId of ids) {
    getMLBTeamLeague(teamId);

    if (teamId === originatingTeamId) {
      throw new Error(
        "Originating organization cannot claim its own player."
      );
    }
  }

  const restricted = new Set(restrictedTeamIds);

  if (restricted.size !== restrictedTeamIds.length) {
    throw new Error("Duplicate restricted organizations.");
  }

  for (const teamId of restricted) {
    if (!ids.includes(teamId)) {
      throw new Error(
        "Restricted organization must have a pending claim."
      );
    }
  }

  if (ids.length === 0) {
    return {
      status: "no-claims",
      winningTeamId: null,
      claimingTeamIds: [],
      highestPriorityTeamIds: [],
    };
  }

  const unrestrictedIds = ids.filter(
    teamId => !restricted.has(teamId)
  );

  const priorityIds =
    unrestrictedIds.length > 0
      ? unrestrictedIds
      : ids;

  const defeated = new Set<number>();

  for (let i = 0; i < priorityIds.length; i++) {
    for (let j = i + 1; j < priorityIds.length; j++) {
      const comparison = compareWaiverClaimPriority(
        originatingTeamId,
        priorityIds[i],
        priorityIds[j],
        referenceSeason,
        standings
      );

      if (comparison.comparison === -1) {
        defeated.add(priorityIds[j]);
      } else if (comparison.comparison === 1) {
        defeated.add(priorityIds[i]);
      }
    }
  }

  const highestPriorityTeamIds = priorityIds.filter(
    teamId => !defeated.has(teamId)
  );

  if (highestPriorityTeamIds.length === 0) {
    throw new Error(
      "Inconsistent waiver priority comparisons."
    );
  }

  const winningTeamId =
    highestPriorityTeamIds.length === 1
      ? highestPriorityTeamIds[0]
      : null;

  return {
    status:
      winningTeamId !== null
        ? "winner"
        : "unresolved-tie",
    winningTeamId,
    claimingTeamIds: ids,
    highestPriorityTeamIds,
  };
}
