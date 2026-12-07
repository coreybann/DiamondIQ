import type { FranchiseSave } from "./franchiseStorage";
import { loadAIFreeAgentRankings } from "./loadAIFreeAgentRankings";
import { buildAILeagueOfferTargets } from "./buildAILeagueOfferTargets";
import { runAILeagueOfferRound } from "./runAILeagueOfferRound";

export async function previewAILeagueOfferRound(
  franchise: FranchiseSave,
  maxOffersPerTeam = 3
) {
  if (!franchise.universe) {
    throw new Error("Franchise universe has not been initialized.");
  }

  if (franchise.phase !== "offseason") {
    throw new Error("AI offseason offer rounds require the offseason.");
  }

  const rankings = await loadAIFreeAgentRankings(franchise);

  const targetsByTeam = buildAILeagueOfferTargets(rankings);

  const result = runAILeagueOfferRound(
    franchise.universe,
    franchise.teamId,
    targetsByTeam,
    maxOffersPerTeam
  );

  return {
    ...result,
    previewOnly: true,
    teamsWithRankings: rankings.length,
    totalRankedTargets: rankings.reduce(
      (sum, team) => sum + team.targets.length,
      0
    ),
    totalEligibleTargets: Array.from(
      targetsByTeam.values()
    ).reduce(
      (sum, targets) => sum + targets.length,
      0
    ),
  };
}
