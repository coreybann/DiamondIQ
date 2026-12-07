import {
  calculateLatestWaiverPlacementDate,
} from "./calculateLatestWaiverPlacementDate";
import type { GMUniverse } from "./universeTypes";
import {
  placeDFAPlayerOnWaivers,
} from "./placeDFAPlayerOnWaivers";

export function runAIWaiverPlacementRound(
  universe: GMUniverse,
  humanTeamId: number
) {
  if (
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human-controlled team.");
  }

  const records = universe.dfaRecords ?? [];

  if (
    new Set(records.map(record => record.id)).size !==
    records.length
  ) {
    throw new Error("Duplicate DFA record identifiers.");
  }

  const pending = records
    .filter(record => record.status === "pending")
    .sort(
      (a, b) =>
        a.resolutionDeadline.localeCompare(
          b.resolutionDeadline
        ) ||
        a.playerId - b.playerId ||
        a.id.localeCompare(b.id)
    );

  let current = universe;

  const results: {
    recordId: string;
    playerId: number;
    teamId: number;
    status:
      | "placed-on-waivers"
      | "awaiting-gm-action"
      | "deadline-expired"
      | "alternative-resolution-required"
      | "execution-error";
    executed: boolean;
    reason: string | null;
  }[] = [];

  for (const record of pending) {
    const base = {
      recordId: record.id,
      playerId: record.playerId,
      teamId: record.teamId,
    };

    if (universe.currentDate > record.resolutionDeadline) {
      results.push({
        ...base,
        status: "deadline-expired",
        executed: false,
        reason: "DFA resolution deadline has passed.",
      });

      continue;
    }

    if (record.teamId === humanTeamId) {
      results.push({
        ...base,
        status: "awaiting-gm-action",
        executed: false,
        reason: "Awaiting human GM transaction decision.",
      });

      continue;
    }

    try {
      const latestPlacementDate =
        calculateLatestWaiverPlacementDate(
          record.designationDate,
          record.resolutionDeadline
        );

      if (
        latestPlacementDate === null ||
        universe.currentDate > latestPlacementDate
      ) {
        results.push({
          ...base,
          status: "alternative-resolution-required",
          executed: false,
          reason:
            "Insufficient time remains to complete waivers.",
        });

        continue;
      }

      current = placeDFAPlayerOnWaivers(
        current,
        record.teamId,
        record.id
      );

      results.push({
        ...base,
        status: "placed-on-waivers",
        executed: true,
        reason: null,
      });
    } catch (error) {
      results.push({
        ...base,
        status: "execution-error",
        executed: false,
        reason:
          error instanceof Error
            ? error.message
            : String(error),
      });
    }
  }

  return {
    universe: current,
    processedDate: universe.currentDate,
    humanTeamId,
    results,
    summary: {
      evaluated: results.length,
      placedOnWaivers: results.filter(
        r => r.status === "placed-on-waivers"
      ).length,
      awaitingGMAction: results.filter(
        r => r.status === "awaiting-gm-action"
      ).length,
      deadlineExpired: results.filter(
        r => r.status === "deadline-expired"
      ).length,
      alternativeResolutionRequired: results.filter(
        r => r.status === "alternative-resolution-required"
      ).length,
      executionErrors: results.filter(
        r => r.status === "execution-error"
      ).length,
    },
  };
}
