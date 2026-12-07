import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { executeAISigningWithRosterSpace } from "./executeAISigningWithRosterSpace";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { rankFranchisePlayerOffers } from "./rankFranchisePlayerOffers";
import { getPlayerNegotiationStartDate } from "./getPlayerNegotiationStartDate";
import { evaluatePlayerContractDecision } from "./evaluatePlayerContractDecision";
import { evaluateAISigningEligibility } from "./evaluateAISigningEligibility";
import { acceptAndSignFreeAgent } from "./acceptAndSignFreeAgent";
import type { GMUniverse } from "./universeTypes";

export type AIPlayerSigningInput = {
  playerId: number;
  marketYears: number;
  marketAnnualSalaryMillions: number;
  projectedWar: number;
  needScore: number;
  needScoreByTeam?: ReadonlyMap<number, number>;
  projections?: ReadonlyMap<number, PlayerWarProjection>;
  contextByTeam: Parameters<
    typeof rankFranchisePlayerOffers
  >[4];
};

export function executeAIPlayerSigning(
  universe: GMUniverse,
  humanTeamId: number,
  input: AIPlayerSigningInput
) {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human-controlled team not found.");
  }

  const player = universe.players.find(
    entry => entry.id === input.playerId
  );

  if (!player) {
    throw new Error("Free agent player not found.");
  }

  const rankedOffers = rankFranchisePlayerOffers(
    universe,
    input.playerId,
    input.marketYears,
    input.marketAnnualSalaryMillions,
    input.contextByTeam
  );

  const preferredOffer = rankedOffers[0] ?? null;

  const negotiationStartDate =
    getPlayerNegotiationStartDate(
      universe,
      input.playerId
    ) ?? universe.currentDate;

  const decision = evaluatePlayerContractDecision({
    playerId: input.playerId,
    age: player.age,
    marketAnnualSalaryMillions:
      input.marketAnnualSalaryMillions,
    negotiationStartDate,
    currentDate: universe.currentDate,
    preferredOfferScore:
      preferredOffer?.overallScore ?? null,
  });

  const base = {
    playerId: input.playerId,
    playerName: player.name,
    preferredOffer,
    decision,
    designatedPlayerId: null as number | null,
    rosterSpace: null as ReturnType<
      typeof executeAISigningWithRosterSpace
    >["rosterSpace"],
  };

  if (!preferredOffer || decision.decision !== "accept") {
    return {
      ...base,
      universe,
      signed: false,
      eligibility: null,
      reason: decision.reason,
    };
  }

  if (!isManagementActionAuthorized(universe, humanTeamId, preferredOffer.teamId, "freeAgentSignings", "ai")) {
    return {
      ...base,
      universe,
      signed: false,
      eligibility: null,
      reason:
        "Player prefers the human-controlled team's offer. Manual signing required.",
    };
  }

  const eligibility = evaluateAISigningEligibility(
    universe,
    humanTeamId,
    preferredOffer.offerId,
    {
      projectedWar: input.projectedWar,
      needScore:
        input.needScoreByTeam?.get(
          preferredOffer.teamId
        ) ?? input.needScore,
    }
  );

  if (!eligibility.canSign) {
    if (
      input.projections &&
      eligibility.fortyManCount === 40 &&
      eligibility.availableRosterSpots === 0 &&
      /40-man/i.test(eligibility.reason)
    ) {
      const execution = executeAISigningWithRosterSpace(
        universe,
        humanTeamId,
        preferredOffer.offerId,
        {
          projectedWar: input.projectedWar,
          needScore:
            input.needScoreByTeam?.get(
              preferredOffer.teamId
            ) ?? input.needScore,
        },
        input.projections
      );

      return {
        ...base,
        universe: execution.universe,
        signed: execution.signed,
        designatedPlayerId:
          execution.designatedPlayerId,
        rosterSpace: execution.rosterSpace,
        eligibility: execution.eligibility,
        reason: execution.reason,
      };
    }

    return {
      ...base,
      universe,
      signed: false,
      eligibility,
      reason: eligibility.reason,
    };
  }

  const signedUniverse = acceptAndSignFreeAgent(
    universe,
    preferredOffer.offerId
  );

  return {
    ...base,
    universe: signedUniverse,
    signed: true,
    eligibility,
    reason:
      "Player accepted the preferred AI contract and completed signing.",
  };
}
