import { generatePlayerNegotiationDemand } from "./generatePlayerNegotiationDemand";
import { generatePlayerContractDemandOptions } from "./generatePlayerContractDemandOptions";
import { generateAIContractLengthLimit } from "./generateAIContractLengthLimit";
import { evaluatePlayerContractPreference } from "./evaluatePlayerContractPreference";

type ContractDecision = Parameters<
  typeof generatePlayerNegotiationDemand
>[0];

type PreferenceInput = Parameters<
  typeof evaluatePlayerContractPreference
>[0];

export type AIPlayerContractDemandInput = {
  decision: ContractDecision;
  currentPreference: PreferenceInput;
  maximumAnnualSalaryMillions: number;
};

export function evaluateAIPlayerContractDemand(
  input: AIPlayerContractDemandInput
) {
  const {
    decision,
    currentPreference,
    maximumAnnualSalaryMillions,
  } = input;

  if (decision.playerId !== currentPreference.playerId) {
    throw new Error("Player negotiation identity mismatch.");
  }

  if (
    !Number.isFinite(maximumAnnualSalaryMillions) ||
    maximumAnnualSalaryMillions <= 0
  ) {
    throw new Error("Invalid AI salary limit.");
  }

  const currentScore =
    evaluatePlayerContractPreference(
      currentPreference
    ).overallScore;

  if (decision.preferredOfferScore !== currentScore) {
    throw new Error("Player negotiation preference score mismatch.");
  }

  const salaryLimit = Math.min(
    100,
    maximumAnnualSalaryMillions
  );

  const demand =
    generatePlayerNegotiationDemand(decision);

  const lengthLimit = generateAIContractLengthLimit(
    currentPreference.age,
    currentPreference.marketYears,
    currentPreference.years
  );

  const base = {
    playerId: currentPreference.playerId,
    demand,
    lengthLimit,
    maximumAnnualSalaryMillions: salaryLimit,
  };

  if (!demand.shouldRequestImprovement) {
    return {
      ...base,
      shouldCounter: false,
      contractOptions: null,
      reason: demand.reason,
    };
  }

  const contractOptions =
    generatePlayerContractDemandOptions({
      currentPreference,
      requiredPreferenceScore: demand.requiredScore,
      maximumAnnualSalaryMillions: salaryLimit,
      maximumContractYears:
        lengthLimit.maximumContractYears,
    });

  return {
    ...base,
    shouldCounter: contractOptions.optionCount > 0,
    contractOptions,
    reason:
      contractOptions.optionCount > 0
        ? "Player demands can be satisfied within AI contract limits."
        : "Player demands exceed available AI contract limits.",
  };
}
