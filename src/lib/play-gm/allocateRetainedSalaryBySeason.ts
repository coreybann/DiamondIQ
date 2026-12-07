import type {
  GMRetainedSalaryObligation,
} from "./retainedSalaryTypes";

export type GMRetainedSalarySeasonAllocation = {
  season: number;
  retainedSalaryMillions: number;
};

export function allocateRetainedSalaryBySeason(
  obligation: GMRetainedSalaryObligation,
  allocations: readonly GMRetainedSalarySeasonAllocation[]
) {
  const total = obligation.totalRetainedSalaryMillions;

  if (total === undefined || total === null) {
    throw new Error("Total retained salary is unknown.");
  }

  if (!Number.isFinite(total) || total < 0) {
    throw new Error("Invalid total retained salary.");
  }

  const seasons = new Set<number>();
  let allocatedTotal = 0;

  for (const allocation of allocations) {
    if (
      !Number.isSafeInteger(allocation.season) ||
      allocation.season < obligation.season ||
      allocation.season > 2100
    ) {
      throw new Error("Invalid retained salary season.");
    }

    if (seasons.has(allocation.season)) {
      throw new Error("Duplicate retained salary season.");
    }

    if (
      !Number.isFinite(allocation.retainedSalaryMillions) ||
      allocation.retainedSalaryMillions < 0
    ) {
      throw new Error("Invalid seasonal retained salary.");
    }

    seasons.add(allocation.season);
    allocatedTotal += allocation.retainedSalaryMillions;
  }

  if (Math.abs(allocatedTotal - total) > 0.000001) {
    throw new Error(
      "Seasonal allocations do not reconcile with retained salary."
    );
  }

  const schedule = allocations
    .map(allocation => ({ ...allocation }))
    .sort((a, b) => a.season - b.season);

  return {
    obligationId: obligation.id,
    playerId: obligation.playerId,
    teamId: obligation.teamId,
    totalRetainedSalaryMillions: total,
    allocatedSalaryMillions: Number(
      allocatedTotal.toFixed(6)
    ),
    currentSeasonRetainedSalaryMillions:
      schedule.find(
        allocation =>
          allocation.season === obligation.season
      )?.retainedSalaryMillions ?? 0,
    allocations: schedule,
  };
}
