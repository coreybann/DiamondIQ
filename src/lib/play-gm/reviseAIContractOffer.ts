import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { evaluateAIOfferOwnership } from "./evaluateAIOfferOwnership";
import { reviseContractOffer } from "./reviseContractOffer";
import { validateContractOffer } from "./validateContractOffer";
import type { GMUniverse } from "./universeTypes";

export type AIContractRevisionInput = {
  years: number;
  annualSalaryMillions: number;
  projectedWar: number;
  needScore: number;
};

export function reviseAIContractOffer(
  universe: GMUniverse,
  humanTeamId: number,
  offerId: string,
  input: AIContractRevisionInput
) {
  const existing = (universe.contractOffers ?? []).find(
    (offer) => offer.id === offerId
  );

  if (!existing) {
    throw new Error("Contract offer not found.");
  }

  if (!isManagementActionAuthorized(universe, humanTeamId, existing.teamId, "freeAgentSignings", "ai")) {
    throw new Error("Cannot automate the human-controlled team.");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending offers can be revised.");
  }

  const validation = validateContractOffer(
    universe,
    existing.playerId,
    existing.teamId,
    input.years,
    input.annualSalaryMillions
  );

  if (!validation.valid) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval: null,
      reason: validation.reason,
    };
  }

  const totalValueMillions = Number(
    (input.years * input.annualSalaryMillions).toFixed(3)
  );

  if (
    input.annualSalaryMillions < existing.annualSalaryMillions ||
    totalValueMillions < existing.totalValueMillions ||
    (
      input.annualSalaryMillions === existing.annualSalaryMillions &&
      totalValueMillions === existing.totalValueMillions
    )
  ) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval: null,
      reason: "Revised offer must improve existing contract terms.",
    };
  }

  const approval = evaluateAIOfferOwnership(
    universe,
    existing.teamId,
    existing.playerId,
    input
  );

  if (!approval.canSubmitOffer) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval,
      reason: approval.reason,
    };
  }

  const result = reviseContractOffer(
    universe,
    offerId,
    input.years,
    input.annualSalaryMillions
  );

  return {
    ...result,
    revised: true,
    approval,
    reason: "Ownership approved the revised contract offer.",
  };
}
