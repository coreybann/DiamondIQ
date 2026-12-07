import type { GMUniverse } from "./universeTypes";
import {
  allocateRetainedSalaryBySeason,
} from "./allocateRetainedSalaryBySeason";

export function evaluateTeamRetainedSalary(
  universe: GMUniverse,
  teamId: number,
  season: number = universe.season
) {
  if (
    !Number.isSafeInteger(season) ||
    season < 1900 ||
    season > 2100
  ) {
    throw new Error("Invalid retained salary reference season.");
  }

  const teams = universe.teams.filter(
    team => team.id === teamId
  );

  if (teams.length !== 1) {
    throw new Error("Invalid retained salary team.");
  }

  const obligations = (
    universe.retainedSalaryObligations ?? []
  ).filter(obligation => obligation.teamId === teamId);

  const ids = new Set<string>();
  const sources = new Set<string>();

  let knownRetainedSalaryMillions = 0;
  let knownFutureSalaryMillions = 0;

  const unresolvedObligationIds: string[] = [];
  const includedObligationIds: string[] = [];

  for (const obligation of obligations) {
    const sourceKey =
      `${obligation.source}:${obligation.sourceRecordId}:${obligation.playerId}`;

    if (
      ids.has(obligation.id) ||
      sources.has(sourceKey)
    ) {
      throw new Error("Duplicate retained salary obligation.");
    }

    ids.add(obligation.id);
    sources.add(sourceKey);

    if (obligation.seasonAllocations !== undefined) {
      const schedule = allocateRetainedSalaryBySeason(
        obligation,
        obligation.seasonAllocations
      );

      for (const allocation of schedule.allocations) {
        if (allocation.season === season) {
          knownRetainedSalaryMillions +=
            allocation.retainedSalaryMillions;
        }

        if (allocation.season > season) {
          knownFutureSalaryMillions +=
            allocation.retainedSalaryMillions;
        }
      }

      includedObligationIds.push(obligation.id);
      continue;
    }

    if (
      obligation.status === "resolved" &&
      obligation.retainedSalaryMillions === 0 &&
      (
        obligation.totalRetainedSalaryMillions == null ||
        obligation.totalRetainedSalaryMillions === 0
      )
    ) {
      continue;
    }

    if (
      obligation.status === "active" &&
      obligation.totalRetainedSalaryMillions == null &&
      obligation.retainedSalaryMillions !== null
    ) {
      const amount = obligation.retainedSalaryMillions;

      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error("Invalid legacy retained salary.");
      }

      if (obligation.season === season) {
        knownRetainedSalaryMillions += amount;
        includedObligationIds.push(obligation.id);
      }

      if (obligation.season > season) {
        knownFutureSalaryMillions += amount;
      }

      continue;
    }

    unresolvedObligationIds.push(obligation.id);
  }

  return {
    teamId,
    season,
    knownRetainedSalaryMillions: Number(
      knownRetainedSalaryMillions.toFixed(6)
    ),
    knownFutureSalaryMillions: Number(
      knownFutureSalaryMillions.toFixed(6)
    ),
    obligationCount: obligations.length,
    includedObligationIds,
    unresolvedObligationIds,
    retainedSalaryComplete:
      unresolvedObligationIds.length === 0,
  };
}
