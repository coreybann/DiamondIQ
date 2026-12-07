import { getFranchise } from "./franchiseStorage";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";
import { migrateDFADeadlines } from "./migrateDFADeadlines";

async function performDFADeadlineMigration(
  franchiseId: string
) {
  if (!franchiseId.trim()) {
    throw new Error("Invalid franchise ID.");
  }

  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  const migration = migrateDFADeadlines(
    franchise.universe
  );

  if (!migration.migrated) {
    return {
      franchise,
      migrated: false,
      updatedRecords: 0,
    };
  }

  const saved = await updateFranchiseUniverse(
    franchiseId,
    current => migrateDFADeadlines(current).universe,
    franchise.revision ?? 0
  );

  return {
    franchise: saved,
    migrated: true,
    updatedRecords: migration.updatedRecords,
  };
}


type MigrationResult = Awaited<
  ReturnType<typeof performDFADeadlineMigration>
>;

const activeMigrations = new Map<
  string,
  Promise<MigrationResult>
>();

export function migrateFranchiseDFADeadlines(
  franchiseId: string
): Promise<MigrationResult> {
  const existing = activeMigrations.get(franchiseId);

  if (existing) {
    return existing;
  }

  const migration = performDFADeadlineMigration(
    franchiseId
  ).finally(() => {
    activeMigrations.delete(franchiseId);
  });

  activeMigrations.set(franchiseId, migration);

  return migration;
}
