import { getFranchise } from "./franchiseStorage";
import { getFranchiseStartingDate } from "./getFranchiseStartingDate";
import { repairFreeAgentEligibility } from "./repairFreeAgentEligibility";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";

export async function persistFreeAgentEligibilityRepair(
  franchiseId: string
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  const startingDate = getFranchiseStartingDate(
    franchise.universe
  );

  if (!startingDate || franchise.phase !== "offseason") {
    return { franchise, repairedCount: 0 };
  }

  const preview = repairFreeAgentEligibility(
    franchise.universe,
    2027,
    startingDate
  );

  if (preview.repairedCount === 0) {
    return { franchise, repairedCount: 0 };
  }

  const saved = await updateFranchiseUniverse(
    franchiseId,
    (universe) => ({
      ...repairFreeAgentEligibility(
        universe,
        2027,
        startingDate
      ).universe,
      startingDate,
    }),
    franchise.revision ?? 0
  );

  return {
    franchise: saved,
    repairedCount: preview.repairedCount,
  };
}
