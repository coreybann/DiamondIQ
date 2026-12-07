import { evaluateOwnershipApproval } from "./evaluateOwnershipApproval";
import type { GMTeam } from "./universeTypes";

export type ContractOwnershipInput = {
  annualSalaryMillions: number;
  years: number;
  projectedWar: number;
  needScore: number;
};

const MARKET_VALUE_PER_WAR_MILLIONS = 8;

export function evaluateContractOwnership(
  team: GMTeam,
  input: ContractOwnershipInput
) {
  const estimatedAnnualValueMillions = Number(
    (
      Math.max(0, input.projectedWar) *
      MARKET_VALUE_PER_WAR_MILLIONS
    ).toFixed(3)
  );

  const annualSurplusMillions = Number(
    (
      estimatedAnnualValueMillions -
      input.annualSalaryMillions
    ).toFixed(3)
  );

  const approval = evaluateOwnershipApproval(team, {
    ...input,
    annualSurplusMillions,
  });

  return {
    ...approval,
    estimatedAnnualValueMillions,
    annualSurplusMillions,
    marketValuePerWarMillions:
      MARKET_VALUE_PER_WAR_MILLIONS,
  };
}
