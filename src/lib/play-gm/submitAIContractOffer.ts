import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { evaluateAIOfferOwnership } from "./evaluateAIOfferOwnership";
import { submitContractOffer } from "./submitContractOffer";
import { canSignFreeAgent } from "./canSignFreeAgent";
import type { ContractOwnershipInput } from "./evaluateContractOwnership";
import type { GMUniverse } from "./universeTypes";

export function submitAIContractOffer(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  playerId: number,
  input: ContractOwnershipInput
) {
  if (!isManagementActionAuthorized(universe, humanTeamId, teamId, "freeAgentSignings", "ai")) {
    throw new Error("AI cannot submit offers for the human-controlled team.");
  }

  const eligibility = canSignFreeAgent(universe, playerId);

  if (!eligibility.eligible) {
    return {
      universe,
      submitted: false,
      offer: null,
      approval: null,
      reason: eligibility.reason,
    };
  }

  const approval = evaluateAIOfferOwnership(
    universe,
    teamId,
    playerId,
    input
  );

  if (!approval.canSubmitOffer) {
    return {
      universe,
      submitted: false,
      offer: null,
      approval,
      reason: approval.reason,
    };
  }

  const result = submitContractOffer(
    universe,
    playerId,
    teamId,
    input.years,
    input.annualSalaryMillions
  );

  return {
    universe: result.universe,
    submitted: true,
    offer: result.offer,
    approval,
    reason: "Ownership approved the contract offer.",
  };
}
