import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { runAITeamOfferRound } from "./runAITeamOfferRound";
import type { RankedAIContractInput } from "./submitRankedAIContractOffer";
import type { GMUniverse } from "./universeTypes";

export type AILeagueOfferTargets = ReadonlyMap<
  number,
  readonly RankedAIContractInput[]
>;

export function runAILeagueOfferRound(
  universe: GMUniverse,
  humanTeamId: number,
  targetsByTeam: AILeagueOfferTargets,
  maxOffersPerTeam = 3
) {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Human-controlled team not found.");
  }

  if (
    !Number.isInteger(maxOffersPerTeam) ||
    maxOffersPerTeam < 0
  ) {
    throw new Error("Invalid maximum offers per team.");
  }

  let updatedUniverse = universe;

  const teamResults: ReturnType<
    typeof runAITeamOfferRound
  >[] = [];

  const aiTeams = universe.teams.filter(
    team => isManagementActionAuthorized(universe, humanTeamId, team.id, "freeAgentSignings", "ai")
  );

  for (const team of aiTeams) {
    const targets = targetsByTeam.get(team.id) ?? [];

    const result = runAITeamOfferRound(
      updatedUniverse,
      humanTeamId,
      team.id,
      targets,
      maxOffersPerTeam
    );

    updatedUniverse = result.universe;
    teamResults.push(result);
  }

  return {
    universe: updatedUniverse,
    humanTeamId,
    teamsProcessed: teamResults.length,
    teamsSubmittingOffers: teamResults.filter(
      result => result.submittedCount > 0
    ).length,
    submittedCount: teamResults.reduce(
      (sum, result) => sum + result.submittedCount,
      0
    ),
    attemptedCount: teamResults.reduce(
      (sum, result) => sum + result.attemptedCount,
      0
    ),
    skippedCount: teamResults.reduce(
      (sum, result) => sum + result.skippedCount,
      0
    ),
    teamResults,
  };
}
