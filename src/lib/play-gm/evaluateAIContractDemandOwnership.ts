import { evaluateAIOfferOwnership } from "./evaluateAIOfferOwnership";
import type { evaluateAIPlayerContractDemand } from "./evaluateAIPlayerContractDemand";
import type { GMUniverse } from "./universeTypes";

type DemandEvaluation = ReturnType<
  typeof evaluateAIPlayerContractDemand
>;

export type AIContractDemandOwnershipInput = {
  demandEvaluation: DemandEvaluation;
  projectedWar: number;
  needScore: number;
};

export function evaluateAIContractDemandOwnership(
  universe: GMUniverse,
  teamId: number,
  input: AIContractDemandOwnershipInput
) {
  const {
    demandEvaluation,
    projectedWar,
    needScore,
  } = input;

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("AI team not found.");
  }

  if (
    !Number.isFinite(projectedWar) ||
    !Number.isFinite(needScore) ||
    needScore < 0 ||
    needScore > 100
  ) {
    throw new Error("Invalid contract ownership evaluation inputs.");
  }

  const playerId = demandEvaluation.playerId;

  const options =
    demandEvaluation.shouldCounter
      ? demandEvaluation.contractOptions?.options ?? []
      : [];

  const evaluatedOptions = options.map(option => {
    const approval = evaluateAIOfferOwnership(
      universe,
      teamId,
      playerId,
      {
        years: option.years,
        annualSalaryMillions:
          option.annualSalaryMillions,
        projectedWar,
        needScore,
      }
    );

    return {
      ...option,
      approval,
      approved: approval.canSubmitOffer,
    };
  });

  const approvedOptions = evaluatedOptions
    .filter(option => option.approved)
    .sort(
      (a, b) =>
        a.totalValueMillions - b.totalValueMillions ||
        a.years - b.years ||
        a.annualSalaryMillions - b.annualSalaryMillions
    );

  const selectedOption = approvedOptions[0] ?? null;

  return {
    teamId,
    playerId,
    evaluatedOptionCount: evaluatedOptions.length,
    approvedOptionCount: approvedOptions.length,
    deniedOptionCount:
      evaluatedOptions.length - approvedOptions.length,
    evaluatedOptions,
    approvedOptions,
    selectedOption,
    shouldCounter: selectedOption !== null,
    reason: selectedOption
      ? "Ownership approved a contract satisfying player demands."
      : evaluatedOptions.length > 0
        ? "Ownership denied all proposed contract alternatives."
        : "No feasible player contract alternatives available.",
  };
}
