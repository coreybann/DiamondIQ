import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { evaluateAINegotiationCooldown } from "./evaluateAINegotiationCooldown";
import { evaluateAIPlayerContractDemand } from "./evaluateAIPlayerContractDemand";
import { evaluateAIContractDemandOwnership } from "./evaluateAIContractDemandOwnership";
import { reviseAIContractOffer } from "./reviseAIContractOffer";
import type { AIPlayerContractDemandInput } from "./evaluateAIPlayerContractDemand";
import type { GMUniverse } from "./universeTypes";

export type AIPlayerDemandRevisionInput =
  AIPlayerContractDemandInput & {
    projectedWar: number;
    needScore: number;
  };

export function reviseAIContractForPlayerDemand(
  universe: GMUniverse,
  humanTeamId: number,
  offerId: string,
  input: AIPlayerDemandRevisionInput
) {
  const existing = (universe.contractOffers ?? []).find(
    offer => offer.id === offerId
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

  const player = universe.players.find(
    entry => entry.id === existing.playerId
  );

  if (!player) {
    throw new Error("Contract player not found.");
  }

  if (
    input.currentPreference.playerId !== existing.playerId ||
    input.currentPreference.age !== player.age ||
    input.currentPreference.years !== existing.years ||
    input.currentPreference.annualSalaryMillions !==
      existing.annualSalaryMillions
  ) {
    throw new Error("Player demand does not match existing offer.");
  }

  if (input.decision.timing.currentDate !== universe.currentDate) {
    throw new Error("Player negotiation decision is outdated.");
  }

  const cooldown = evaluateAINegotiationCooldown(
    existing,
    universe.currentDate
  );

  if (!cooldown.canRevise) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval: null,
      demandEvaluation: null,
      ownershipEvaluation: null,
      reason: cooldown.reason,
    };
  }

  const demandEvaluation =
    evaluateAIPlayerContractDemand(input);

  if (!demandEvaluation.shouldCounter) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval: null,
      demandEvaluation,
      ownershipEvaluation: null,
      reason: demandEvaluation.reason,
    };
  }

  const ownershipEvaluation =
    evaluateAIContractDemandOwnership(
      universe,
      existing.teamId,
      {
        demandEvaluation,
        projectedWar: input.projectedWar,
        needScore: input.needScore,
      }
    );

  const selected = ownershipEvaluation.selectedOption;

  if (!selected) {
    return {
      universe,
      revised: false,
      offer: existing,
      approval: null,
      demandEvaluation,
      ownershipEvaluation,
      reason: ownershipEvaluation.reason,
    };
  }

  const revision = reviseAIContractOffer(
    universe,
    humanTeamId,
    offerId,
    {
      years: selected.years,
      annualSalaryMillions:
        selected.annualSalaryMillions,
      projectedWar: input.projectedWar,
      needScore: input.needScore,
    }
  );

  return {
    ...revision,
    demandEvaluation,
    ownershipEvaluation,
    reason: revision.revised
      ? "Ownership approved a player-requested counteroffer."
      : revision.reason,
  };
}
