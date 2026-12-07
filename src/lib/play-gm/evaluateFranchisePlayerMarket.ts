import type { GMUniverse } from "./universeTypes";
import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";
import { canSignFreeAgent } from "./canSignFreeAgent";
import { buildLeagueContractPreferenceContext } from "./buildLeagueContractPreferenceContext";
import { rankFranchisePlayerOffers } from "./rankFranchisePlayerOffers";

export type FranchisePlayerMarketInput = {
  playerId: number;
  projectedWar: number;
  marketYears: number;
  marketAnnualSalaryMillions: number;
  formerTeamId: number | null;
  previousTeamIds?: readonly number[];
};

export function evaluateFranchisePlayerMarket(
  universe: GMUniverse,
  strengths: readonly TeamPositionStrength[],
  input: FranchisePlayerMarketInput
) {
  const player = universe.players.find(
    (entry) => entry.id === input.playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  const eligibility = canSignFreeAgent(
    universe,
    input.playerId
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const teamIds = new Set(
    universe.teams.map((team) => team.id)
  );

  const strengthIds = new Set(
    strengths.map((strength) => strength.teamId)
  );

  if (
    teamIds.size !== 30 ||
    universe.teams.length !== 30 ||
    strengths.length !== 30 ||
    strengthIds.size !== 30 ||
    [...teamIds].some((id) => !strengthIds.has(id))
  ) {
    throw new Error(
      "Complete league roster strength data is required."
    );
  }

  const contextByTeam =
    buildLeagueContractPreferenceContext(
      strengths,
      {
        position: player.position,
        projectedWar: input.projectedWar,
        formerTeamId: input.formerTeamId,
        previousTeamIds: input.previousTeamIds,
      }
    );

  const rankedOffers = rankFranchisePlayerOffers(
    universe,
    player.id,
    input.marketYears,
    input.marketAnnualSalaryMillions,
    contextByTeam
  );

  return {
    playerId: player.id,
    playerName: player.name,
    position: player.position,
    teamsEvaluated: contextByTeam.size,
    pendingOfferCount: rankedOffers.length,
    preferredOffer: rankedOffers[0] ?? null,
    rankedOffers,
    contextByTeam,
  };
}
