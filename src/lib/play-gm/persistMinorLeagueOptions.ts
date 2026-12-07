import { getFranchise } from "./franchiseStorage";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";
import { initializeMinorLeagueOptions } from "./initializeMinorLeagueOptions";

export async function persistMinorLeagueOptions(
  franchiseId: string
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    return franchise;
  }

  const initialized = initializeMinorLeagueOptions(
    franchise.universe
  );

  if (initialized === franchise.universe) {
    return franchise;
  }

  return updateFranchiseUniverse(
    franchiseId,
    initializeMinorLeagueOptions,
    franchise.revision ?? 0
  );
}
