import { integrateFranchiseNews } from "./integrateFranchiseNews";
import { initializeLeagueNews } from "./manageLeagueNews";
import {
  integratePlayerCareerHistory,
} from "./integratePlayerCareerHistory";

import { getPersistentFranchisePhase } from "./getSimulatedSeasonCalendar";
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
  const originalUniverse = initializeLeagueNews(
    integratePlayerCareerHistory(
      structuredClone(franchise.universe)
    )
  );

  const candidateUniverse = updater(originalUniverse);

  if (!candidateUniverse) {
    throw new Error("Franchise updater returned no universe.");
  }

  if (candidateUniverse.schemaVersion !== 1) {
    throw new Error("Unsupported franchise universe version.");
  }

  const updatedUniverse =
    integrateFranchiseNews(
      integratePlayerCareerHistory(candidateUniverse)
    );

  // Reject inconsistent player ownership before saving.
  validateUniverseRosters(
    updatedUniverse.teams,
    updatedUniverse.players
  );

  // Count each roster once instead of scanning every player per team.
  function countFortyMan(players: GMUniverse["players"]) {
    const counts = new Map<number, number>();

    for (const player of players) {
      if (player.organizationId !== null && player.onFortyMan) {
        counts.set(
          player.organizationId,
          (counts.get(player.organizationId) ?? 0) + 1
        );
      }
    }

    return counts;
  }

  const previousCounts = countFortyMan(franchise.universe.players);
  const updatedCounts = countFortyMan(updatedUniverse.players);

  // Prevent transactions from increasing oversized 40-man rosters.
  for (const team of updatedUniverse.teams) {
    const previousCount = previousCounts.get(team.id) ?? 0;
    const updatedCount = updatedCounts.get(team.id) ?? 0;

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
    phase: getPersistentFranchisePhase(
      updatedUniverse,
      franchise.phase
    ),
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
