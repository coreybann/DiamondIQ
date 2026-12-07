import type { GMUniverse } from "./universeTypes";
import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import { resolveFormerTeamId } from "./resolveFormerTeamId";
import { evaluateFranchisePlayerMarket } from "./evaluateFranchisePlayerMarket";

export function evaluateValuedPlayerMarket(
  universe: GMUniverse,
  strengths: readonly TeamPositionStrength[],
  valuation: FreeAgentValuation
) {
  const candidate = (
    universe.freeAgentCandidates ?? []
  ).find(
    (entry) => entry.playerId === valuation.playerId
  );

  if (!candidate) {
    throw new Error("Free-agent candidate not found.");
  }

  const projectedWar = valuation.projectedWar;
  const contract = valuation.marketContract;

  if (
    projectedWar === null ||
    !Number.isFinite(projectedWar) ||
    !contract ||
    !Number.isInteger(contract.years) ||
    contract.years <= 0 ||
    !Number.isFinite(contract.aavMillions) ||
    contract.aavMillions <= 0
  ) {
    throw new Error(
      "Valid free-agent market projections are required."
    );
  }

  const formerTeamId = resolveFormerTeamId(
    universe,
    candidate.formerTeam
  );

  const market = evaluateFranchisePlayerMarket(
    universe,
    strengths,
    {
      playerId: valuation.playerId,
      projectedWar,
      marketYears: contract.years,
      marketAnnualSalaryMillions: contract.aavMillions,
      formerTeamId,
    }
  );

  return {
    ...market,
    formerTeamId,
    projectedWar,
    marketYears: contract.years,
    marketAnnualSalaryMillions: contract.aavMillions,
  };
}
