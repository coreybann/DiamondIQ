import { getFranchise } from "./franchiseStorage";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";
import { repairFranchisePayroll } from "./repairFranchisePayroll";

export async function persistFranchisePayrollRepair(
  franchiseId: string,
  dataset?: Parameters<typeof repairFranchisePayroll>[1]
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise || !franchise.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (franchise.phase !== "offseason") {
    return {
      franchise,
      repairedCount: 0,
    };
  }

  const preview = repairFranchisePayroll(franchise.universe, dataset);

  if (preview.repairedCount === 0) {
    return {
      franchise,
      repairedCount: 0,
    };
  }

  let repairedCount = 0;

  const saved = await updateFranchiseUniverse(
    franchiseId,
    universe => {
      const result = repairFranchisePayroll(universe, dataset);
      repairedCount = result.repairedCount;
      return result.universe;
    },
    franchise.revision ?? 0
  );

  return {
    franchise: saved,
    repairedCount,
  };
}
