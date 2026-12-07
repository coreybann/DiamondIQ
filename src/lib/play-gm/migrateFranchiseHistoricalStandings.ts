import {
  getFranchise,
  type FranchiseSave,
} from "./franchiseStorage";

import { updateFranchiseUniverse } from "./updateFranchiseUniverse";
import { migrateHistoricalStandings } from "./migrateHistoricalStandings";

async function performHistoricalStandingsMigration(
  franchiseId: string
): Promise<{
  franchise: FranchiseSave;
  migrated: boolean;
  addedRecords: number;
}> {
  if (!franchiseId.trim()) {
    throw new Error("Franchise ID is required.");
  }

  const franchise = await getFranchise(franchiseId);

  if (!franchise) {
    throw new Error("Franchise save does not exist.");
  }

  if (!franchise.universe) {
    throw new Error(
      "This franchise does not have an initialized universe."
    );
  }

  const expectedRevision = franchise.revision ?? 0;

  const migration = await migrateHistoricalStandings(
    franchise.universe
  );

  if (!migration.migrated) {
    return {
      franchise,
      migrated: false,
      addedRecords: 0,
    };
  }

  const saved = await updateFranchiseUniverse(
    franchiseId,
    currentUniverse => ({
      ...currentUniverse,
      teamStandings: structuredClone(
        migration.universe.teamStandings
      ),
    }),
    expectedRevision
  );

  return {
    franchise: saved,
    migrated: true,
    addedRecords: migration.addedRecords,
  };
}


type MigrationResult = Awaited<
  ReturnType<typeof performHistoricalStandingsMigration>
>;

const activeMigrations = new Map<
  string,
  Promise<MigrationResult>
>();

export function migrateFranchiseHistoricalStandings(
  franchiseId: string
): Promise<MigrationResult> {
  const existing = activeMigrations.get(franchiseId);

  if (existing) {
    return existing;
  }

  const migration = performHistoricalStandingsMigration(
    franchiseId
  ).finally(() => {
    activeMigrations.delete(franchiseId);
  });

  activeMigrations.set(franchiseId, migration);

  return migration;
}
