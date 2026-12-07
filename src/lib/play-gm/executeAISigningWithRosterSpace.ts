import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { evaluateAIRosterSpace } from "./evaluateAIRosterSpace";
import { designatePlayerForAssignment } from "./designatePlayerForAssignment";
import { evaluateAISigningEligibility } from "./evaluateAISigningEligibility";
import { acceptAndSignFreeAgent } from "./acceptAndSignFreeAgent";

export function executeAISigningWithRosterSpace(
  universe: GMUniverse,
  humanTeamId: number,
  offerId: string,
  input: {
    projectedWar: number;
    needScore: number;
  },
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  const offer = universe.contractOffers?.find(
    offer => offer.id === offerId
  );

  if (!offer) {
    throw new Error("Contract offer not found.");
  }

  const initialEligibility = evaluateAISigningEligibility(
    universe,
    humanTeamId,
    offerId,
    input
  );

  const base = {
    offerId,
    playerId: offer.playerId,
    teamId: offer.teamId,
  };

  if (
    !isManagementActionAuthorized(universe, humanTeamId, offer.teamId, "freeAgentSignings", "ai") ||
    offer.status !== "pending"
  ) {
    return {
      ...base,
      universe,
      signed: false,
      designatedPlayerId: null,
      rosterSpace: null,
      eligibility: initialEligibility,
      reason: initialEligibility.reason,
    };
  }

  if (initialEligibility.canSign) {
    return {
      ...base,
      universe: acceptAndSignFreeAgent(
        universe,
        offerId
      ),
      signed: true,
      designatedPlayerId: null,
      rosterSpace: null,
      eligibility: initialEligibility,
      reason: "Signing completed without a roster move.",
    };
  }

  if (initialEligibility.availableRosterSpots > 0) {
    return {
      ...base,
      universe,
      signed: false,
      designatedPlayerId: null,
      rosterSpace: null,
      eligibility: initialEligibility,
      reason: initialEligibility.reason,
    };
  }

  const rosterSpace = evaluateAIRosterSpace(
    universe,
    humanTeamId,
    offer.teamId,
    offer.playerId,
    input.projectedWar,
    projections
  );

  if (
    !rosterSpace.canAccommodateSigning ||
    !rosterSpace.requiresDFA ||
    !rosterSpace.approvedCandidate
  ) {
    return {
      ...base,
      universe,
      signed: false,
      designatedPlayerId: null,
      rosterSpace,
      eligibility: initialEligibility,
      reason: rosterSpace.reason,
    };
  }

  const candidateId =
    rosterSpace.approvedCandidate.playerId;

  const temporaryUniverse =
    designatePlayerForAssignment(
      universe,
      offer.teamId,
      candidateId
    );

  const updatedEligibility =
    evaluateAISigningEligibility(
      temporaryUniverse,
      humanTeamId,
      offerId,
      input
    );

  if (!updatedEligibility.canSign) {
    return {
      ...base,
      universe,
      signed: false,
      designatedPlayerId: null,
      rosterSpace,
      eligibility: updatedEligibility,
      reason: updatedEligibility.reason,
    };
  }

  const signedUniverse = acceptAndSignFreeAgent(
    temporaryUniverse,
    offerId
  );

  return {
    ...base,
    universe: signedUniverse,
    signed: true,
    designatedPlayerId: candidateId,
    rosterSpace,
    eligibility: updatedEligibility,
    reason: "DFA and free agent signing completed together.",
  };
}
