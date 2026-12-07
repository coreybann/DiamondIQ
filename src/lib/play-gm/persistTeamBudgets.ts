import { getFranchise } from "./franchiseStorage";
import { initializeTeamBudgets } from "./initializeTeamBudgets";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";

export async function persistTeamBudgets(
  franchiseId: string
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  const initialized = initializeTeamBudgets(
    franchise.universe
  );

  const existingTeams = new Map(
    franchise.universe.teams.map((team) => [
      team.id,
      team,
    ])
  );

  const initializedCount = initialized.teams.filter(
    (team) =>
      team.ownershipBudget !== undefined &&
      existingTeams.get(team.id)?.ownershipBudget === undefined
  ).length;

  if (initializedCount === 0) {
    return {
      franchise,
      initializedCount: 0,
    };
  }

  const saved = await updateFranchiseUniverse(
    franchiseId,
    initializeTeamBudgets,
    franchise.revision ?? 0
  );

  return {
    franchise: saved,
    initializedCount,
  };
}
