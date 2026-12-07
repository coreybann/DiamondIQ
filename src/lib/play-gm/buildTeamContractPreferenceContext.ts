import { getPlayingTimePositionWeight } from "./getPlayingTimePositionWeight";
import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";
import type { TeamContractPreferenceContext } from "./rankFranchisePlayerOffers";
import { evaluatePlayingTimeOpportunity } from "./evaluatePlayingTimeOpportunity";
import { evaluateRosterCompetitiveness } from "./evaluateRosterCompetitiveness";
import { evaluateOrganizationalFamiliarity } from "./evaluateOrganizationalFamiliarity";

export type TeamPreferenceContextInput = {
  position: string;
  projectedWar: number;
  formerTeamId: number | null;
  previousTeamIds?: readonly number[];
};

export function buildTeamContractPreferenceContext(
  strength: TeamPositionStrength,
  input: TeamPreferenceContextInput
): TeamContractPreferenceContext {
  const position = input.position.trim().toUpperCase();

  const competition = strength.positions.reduce(
    (result, entry) => {
      const weight = getPlayingTimePositionWeight(
        position,
        entry.position
      );

      return {
        playerCount:
          result.playerCount + entry.playerCount * weight,
        projectedWar:
          result.projectedWar + entry.projectedWar * weight,
      };
    },
    { playerCount: 0, projectedWar: 0 }
  );

  const playingTime = evaluatePlayingTimeOpportunity({
    position,
    projectedWar: input.projectedWar,
    existingPositionWar: competition.projectedWar,
    positionPlayerCount: competition.playerCount,
  });

  const competitiveness =
    evaluateRosterCompetitiveness(strength);

  const familiarity =
    evaluateOrganizationalFamiliarity({
      teamId: strength.teamId,
      formerTeamId: input.formerTeamId,
      previousTeamIds: input.previousTeamIds,
    });

  return {
    playingTimeScore: playingTime.playingTimeScore,
    competitivenessScore:
      competitiveness.competitivenessScore,
    familiarityScore: familiarity.familiarityScore,
  };
}
