import type {
  GMRetainedSalaryObligation,
} from "./retainedSalaryTypes";
import {
  allocateRetainedSalaryBySeason,
  type GMRetainedSalarySeasonAllocation,
} from "./allocateRetainedSalaryBySeason";

export function applyRetainedSalarySchedule(
  obligation: GMRetainedSalaryObligation,
  allocations: readonly GMRetainedSalarySeasonAllocation[]
): GMRetainedSalaryObligation {
  if (obligation.seasonAllocations !== undefined) {
    throw new Error(
      "Retained salary schedule already established."
    );
  }

  if (
    obligation.status !== "requires-review" &&
    !(
      obligation.status === "resolved" &&
      obligation.totalRetainedSalaryMillions === 0
    )
  ) {
    throw new Error(
      "Invalid retained salary obligation status."
    );
  }

  const schedule = allocateRetainedSalaryBySeason(
    obligation,
    allocations
  );

  return {
    ...obligation,
    seasonAllocations: schedule.allocations,
    retainedSalaryMillions:
      schedule.currentSeasonRetainedSalaryMillions,
    status:
      schedule.totalRetainedSalaryMillions > 0
        ? "active"
        : "resolved",
  };
}
