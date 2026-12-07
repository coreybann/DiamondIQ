import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { canSignFreeAgent } from "./canSignFreeAgent";
import { validateContractOffer } from "./validateContractOffer";
import { evaluateAIOfferOwnership } from "./evaluateAIOfferOwnership";
import type { GMUniverse } from "./universeTypes";

export type AISigningEligibilityInput = {
  projectedWar: number;
  needScore: number;
};

export function evaluateAISigningEligibility(
  universe: GMUniverse,
  humanTeamId: number,
  offerId: string,
  input: AISigningEligibilityInput
) {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human-controlled team not found.");
  }

  if (
    !Number.isFinite(input.projectedWar) ||
    !Number.isFinite(input.needScore) ||
    input.needScore < 0 ||
    input.needScore > 100
  ) {
    throw new Error("Invalid signing evaluation inputs.");
  }

  const offer = (universe.contractOffers ?? []).find(
    entry => entry.id === offerId
  );

  if (!offer) {
    throw new Error("Contract offer not found.");
  }

  const team = universe.teams.find(
    entry => entry.id === offer.teamId
  );

  if (!team) {
    throw new Error("Signing team not found.");
  }

  const fortyManCount = universe.players.filter(
    player =>
      player.organizationId === team.id &&
      player.onFortyMan
  ).length;

  const base = {
    offerId,
    playerId: offer.playerId,
    teamId: offer.teamId,
    fortyManCount,
    availableRosterSpots: Math.max(
      0, 40 - fortyManCount
    ),
  };

  function blocked(reason: string) {
    return {
      ...base,
      canSign: false,
      approval: null,
      reason,
    };
  }

  if (!isManagementActionAuthorized(universe, humanTeamId, offer.teamId, "freeAgentSignings", "ai")) {
    return blocked(
      "Human-controlled team requires manual signing approval."
    );
  }

  if (offer.status !== "pending") {
    return blocked("Contract offer is not pending.");
  }

  if ((universe.contractOffers ?? []).some(
    entry =>
      entry.playerId === offer.playerId &&
      entry.status === "accepted"
  )) {
    return blocked(
      "Player already has an accepted contract offer."
    );
  }

  const eligibility = canSignFreeAgent(
    universe,
    offer.playerId
  );

  if (!eligibility.eligible) {
    return blocked(eligibility.reason);
  }

  if (fortyManCount >= 40) {
    return blocked(
      "Signing team has no available 40-man roster spot."
    );
  }

  const validation = validateContractOffer(
    universe,
    offer.playerId,
    offer.teamId,
    offer.years,
    offer.annualSalaryMillions
  );

  if (!validation.valid) {
    return blocked(validation.reason);
  }

  if (
    !Number.isFinite(offer.totalValueMillions) ||
    Math.abs(
      offer.totalValueMillions -
      offer.years * offer.annualSalaryMillions
    ) > 0.001
  ) {
    return blocked("Contract total value is invalid.");
  }

  const approval = evaluateAIOfferOwnership(
    universe,
    offer.teamId,
    offer.playerId,
    {
      years: offer.years,
      annualSalaryMillions:
        offer.annualSalaryMillions,
      projectedWar: input.projectedWar,
      needScore: input.needScore,
    }
  );

  return {
    ...base,
    canSign: approval.canSubmitOffer,
    approval,
    reason: approval.canSubmitOffer
      ? "Final AI signing eligibility and ownership approval confirmed."
      : approval.reason,
  };
}
