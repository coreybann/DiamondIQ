import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { evaluateAIBiddingFlexibility } from "./evaluateAIBiddingFlexibility";
import { generateAIContractProposal } from "./generateAIContractProposal";
import { submitAIContractOffer } from "./submitAIContractOffer";
import type { GMUniverse } from "./universeTypes";

export type RankedAIContractInput = {
  playerId: number;
  marketAnnualSalaryMillions: number;
  marketYears: number;
  fitScore: number;
  projectedWar: number;
  needScore: number;
};

export function submitRankedAIContractOffer(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  target: RankedAIContractInput
) {
  if (!isManagementActionAuthorized(universe, humanTeamId, teamId, "freeAgentSignings", "ai")) {
    throw new Error("Cannot automate the human-controlled team.");
  }

  const financialFlexibility = evaluateAIBiddingFlexibility(
    universe,
    teamId
  );

  const proposal = generateAIContractProposal({
    marketAnnualSalaryMillions:
      target.marketAnnualSalaryMillions,
    marketYears: target.marketYears,
    fitScore: target.fitScore,
    financialFlexibilityScore:
      financialFlexibility.financialFlexibilityScore,
  });

  const result = submitAIContractOffer(
    universe,
    humanTeamId,
    teamId,
    target.playerId,
    {
      annualSalaryMillions: proposal.annualSalaryMillions,
      years: proposal.years,
      projectedWar: target.projectedWar,
      needScore: target.needScore,
    }
  );

  return {
    ...result,
    proposal,
    financialFlexibility,
  };
}
