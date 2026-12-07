import { getFranchiseStartingDate } from "./getFranchiseStartingDate";
import { repairFreeAgentEligibility } from "./repairFreeAgentEligibility";
import type { FranchiseSave } from "./franchiseStorage";
import { loadPlayerWarProjections } from "./loadPlayerWarProjections";
import { loadFreeAgentHistoricalWar } from "./loadFreeAgentHistoricalWar";
import {
  rankAIFreeAgentTargets,
  type AIFreeAgentTarget,
} from "./rankAIFreeAgentTargets";

export type AITeamFreeAgentRankings = {
  teamId: number;
  teamName: string;
  targets: AIFreeAgentTarget[];
};

export async function loadAILeagueMarketData(
  franchise: FranchiseSave
) {
  const universe = franchise.universe
    ? repairFreeAgentEligibility(
        franchise.universe,
        2027,
        getFranchiseStartingDate(franchise.universe) ?? ""
      ).universe
    : undefined;

  if (!universe) {
    throw new Error("Franchise universe has not been initialized.");
  }

  if (!universe.teams.some((team) => team.id === franchise.teamId)) {
    throw new Error("Human-controlled franchise team was not found.");
  }

  const [projections, historicalWar] = await Promise.all([
    loadPlayerWarProjections(franchise.currentSeason),
    loadFreeAgentHistoricalWar(franchise.currentSeason),
  ]);

  const allTeamRankings: AITeamFreeAgentRankings[] =
    universe.teams.map((team) => ({
      teamId: team.id,
      teamName: team.name,
      targets: rankAIFreeAgentTargets(
        universe,
        team.id,
        projections,
        historicalWar
      ),
    }));

  const rankings = allTeamRankings.filter(
    (team) => team.teamId !== franchise.teamId
  );

  return {
    universe,
    projections,
    historicalWar,
    allTeamRankings,
    rankings,
  };
}

export async function loadAIFreeAgentRankings(
  franchise: FranchiseSave
): Promise<AITeamFreeAgentRankings[]> {
  const market = await loadAILeagueMarketData(franchise);

  return market.rankings;
}
