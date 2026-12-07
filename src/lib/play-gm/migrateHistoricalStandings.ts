import type { GMUniverse } from "./universeTypes";
import { initializeHistoricalStandings } from "./initializeHistoricalStandings";

const INITIAL_FRANCHISE_SEASON = 2027;

export async function migrateHistoricalStandings(
  universe: GMUniverse
): Promise<{
  universe: GMUniverse;
  migrated: boolean;
  addedRecords: number;
}> {
  const previousCount =
    universe.teamStandings?.length ?? 0;

  const updated = await initializeHistoricalStandings(
    universe,
    INITIAL_FRANCHISE_SEASON
  );

  const updatedCount =
    updated.teamStandings?.length ?? 0;

  return {
    universe: updated,
    migrated: updated !== universe,
    addedRecords: updatedCount - previousCount,
  };
}
