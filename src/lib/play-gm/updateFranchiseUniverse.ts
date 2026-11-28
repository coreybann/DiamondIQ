import {
  getFranchise,
  saveFranchise,
  type FranchiseSave,
} from "./franchiseStorage";

import type { GMUniverse } from "./universeTypes";
import { validateUniverseRosters } from "./validateUniverseRosters";

export async function updateFranchiseUniverse(
  franchiseId: string,
  updater: (universe: GMUniverse) => GMUniverse,
  expectedRevision?: number
): Promise<FranchiseSave> {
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

  if (
    expectedRevision !== undefined &&
    (!Number.isSafeInteger(expectedRevision) ||
      expectedRevision < 0 ||
      (franchise.revision ?? 0) !== expectedRevision)
  ) {
    throw new Error(
      "Franchise changed since the migration preview. Generate a new preview."
    );
  }

  // Protect the loaded universe from accidental mutation.
  const originalUniverse = structuredClone(franchise.universe);

  const updatedUniverse = updater(originalUniverse);

  if (!updatedUniverse) {
    throw new Error("Franchise updater returned no universe.");
  }

  if (updatedUniverse.schemaVersion !== 1) {
    throw new Error("Unsupported franchise universe version.");
  }

  // Reject inconsistent player ownership before saving.
  validateUniverseRosters(
    updatedUniverse.teams,
    updatedUniverse.players
  );

  // Prevent transactions from increasing oversized 40-man rosters.
  for (const team of updatedUniverse.teams) {
    const previousCount = franchise.universe.players.filter(
      (player) =>
        player.organizationId === team.id && player.onFortyMan
    ).length;

    const updatedCount = updatedUniverse.players.filter(
      (player) =>
        player.organizationId === team.id && player.onFortyMan
    ).length;

    if (updatedCount > 40 && updatedCount > previousCount) {
      throw new Error(
        `${team.name} cannot increase its 40-man roster from ${previousCount} to ${updatedCount} players.`
      );
    }
  }

  const updatedFranchise: FranchiseSave = {
    ...franchise,
    universe: structuredClone(updatedUniverse),
    currentDate: updatedUniverse.currentDate,
    currentSeason: updatedUniverse.season,
    updatedAt: new Date().toISOString(),
  };

  await saveFranchise(updatedFranchise);

  // Reload the committed revision from IndexedDB.
  const savedFranchise = await getFranchise(franchiseId);

  if (!savedFranchise) {
    throw new Error(
      "Franchise was saved but could not be reloaded."
    );
  }

  return savedFranchise;
}
