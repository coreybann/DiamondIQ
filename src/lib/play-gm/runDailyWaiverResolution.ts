import type { GMUniverse } from "./universeTypes";
import {
  resolveWaiverClaims,
} from "./resolveWaiverClaims";

type Inputs = Parameters<typeof resolveWaiverClaims>;

export function runDailyWaiverResolution(
  universe: GMUniverse,
  regularSeasonOpeningDate: Inputs[2],
  championshipSeasonStartDates: Inputs[3]
) {
  const records = universe.dfaRecords ?? [];

  if (
    new Set(records.map(record => record.id)).size !==
    records.length
  ) {
    throw new Error("Duplicate DFA record identifiers.");
  }

  const pending = records
    .filter(record => record.status === "on-waivers")
    .sort(
      (a, b) =>
        (a.waiverDeadline ?? "").localeCompare(
          b.waiverDeadline ?? ""
        ) ||
        a.playerId - b.playerId ||
        a.id.localeCompare(b.id)
    );

  let current = universe;

  const results: {
    recordId: string;
    playerId: number;
    teamId: number;
    status: string;
    updated: boolean;
    error: string | null;
  }[] = [];

  for (const record of pending) {
    try {
      const resolution = resolveWaiverClaims(
        current,
        record.id,
        regularSeasonOpeningDate,
        championshipSeasonStartDates
      );

      const updated = resolution.universe !== current;

      current = resolution.universe;

      results.push({
        recordId: record.id,
        playerId: record.playerId,
        teamId: record.teamId,
        status: resolution.status,
        updated,
        error: null,
      });
    } catch (error) {
      results.push({
        recordId: record.id,
        playerId: record.playerId,
        teamId: record.teamId,
        status: "execution-error",
        updated: false,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      });
    }
  }

  const cleared = results.filter(result =>
    result.updated &&
    current.dfaRecords?.some(
      record =>
        record.id === result.recordId &&
        record.status === "cleared-waivers"
    )
  ).length;

  const awarded = results.filter(result =>
    result.updated &&
    current.dfaRecords?.some(
      record =>
        record.id === result.recordId &&
        record.status === "claimed"
    )
  ).length;

  return {
    universe: current,
    processedDate: universe.currentDate,
    results,
    summary: {
      evaluated: results.length,
      cleared,
      awarded,
      updated: results.filter(r => r.updated).length,
      executionErrors: results.filter(
        r => r.status === "execution-error"
      ).length,
      unresolved: results.filter(r => !r.updated).length,
    },
  };
}
