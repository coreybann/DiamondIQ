import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";
import type { TeamContractPreferenceContext } from "./rankFranchisePlayerOffers";
import {
  buildTeamContractPreferenceContext,
  type TeamPreferenceContextInput,
} from "./buildTeamContractPreferenceContext";

export function buildLeagueContractPreferenceContext(
  strengths: readonly TeamPositionStrength[],
  input: TeamPreferenceContextInput
): Map<number, TeamContractPreferenceContext> {
  const contextByTeam = new Map<
    number,
    TeamContractPreferenceContext
  >();

  for (const strength of strengths) {
    if (contextByTeam.has(strength.teamId)) {
      throw new Error(
        `Duplicate team preference context: ${strength.teamId}.`
      );
    }

    contextByTeam.set(
      strength.teamId,
      buildTeamContractPreferenceContext(
        strength,
        input
      )
    );
  }

  return contextByTeam;
}
