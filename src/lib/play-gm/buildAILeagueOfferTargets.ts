import type {
  AITeamFreeAgentRankings,
} from "./loadAIFreeAgentRankings";
import type {
  RankedAIContractInput,
} from "./submitRankedAIContractOffer";

export function buildAILeagueOfferTargets(
  rankings: readonly AITeamFreeAgentRankings[]
): Map<number, RankedAIContractInput[]> {
  const targetsByTeam = new Map<
    number,
    RankedAIContractInput[]
  >();

  for (const team of rankings) {
    if (targetsByTeam.has(team.teamId)) {
      throw new Error(
        `Duplicate AI rankings for team ${team.teamId}.`
      );
    }

    const targets: RankedAIContractInput[] = [];

    for (const target of team.targets) {
      const projectedWar = target.valuation.projectedWar;
      const contract = target.valuation.marketContract;

      if (
        projectedWar === null ||
        !Number.isFinite(projectedWar) ||
        !Number.isFinite(contract.aavMillions) ||
        contract.aavMillions <= 0 ||
        !Number.isInteger(contract.years) ||
        contract.years < 1 ||
        !Number.isFinite(target.fit.overallFitScore) ||
        target.fit.overallFitScore < 0 ||
        target.fit.overallFitScore > 100 ||
        !Number.isFinite(target.fit.needScore) ||
        target.fit.needScore < 0 ||
        target.fit.needScore > 100
      ) {
        continue;
      }

      targets.push({
        playerId: target.playerId,
        marketAnnualSalaryMillions: contract.aavMillions,
        marketYears: contract.years,
        fitScore: target.fit.overallFitScore,
        projectedWar,
        needScore: target.fit.needScore,
      });
    }

    targetsByTeam.set(team.teamId, targets);
  }

  return targetsByTeam;
}
