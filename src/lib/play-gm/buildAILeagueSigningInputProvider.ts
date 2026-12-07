import { evaluateTeamPositionStrength } from "./evaluateTeamPositionStrength";
import { evaluateValuedPlayerMarket } from "./evaluateValuedPlayerMarket";
import { evaluateFreeAgentFit } from "./evaluateFreeAgentFit";
import { canSignFreeAgent } from "./canSignFreeAgent";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import type { AIPlayerSigningInput } from "./executeAIPlayerSigning";
import type { GMUniverse } from "./universeTypes";

export function buildAILeagueSigningInputProvider(
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  const valuationsByPlayer = new Map<
    number,
    FreeAgentValuation
  >();

  const effectiveProjections = new Map(projections);

  for (const valuation of valuations) {
    if (valuationsByPlayer.has(valuation.playerId)) {
      throw new Error(
        "Duplicate free-agent signing valuation."
      );
    }

    valuationsByPlayer.set(
      valuation.playerId,
      valuation
    );

    const existingProjection =
      effectiveProjections.get(valuation.playerId);

    if (
      (!existingProjection ||
        !Number.isFinite(existingProjection.projectedWar)) &&
      valuation.projectedWar !== null &&
      Number.isFinite(valuation.projectedWar)
    ) {
      effectiveProjections.set(
        valuation.playerId,
        {
          playerId: valuation.playerId,
          projectedWar: valuation.projectedWar,
          season: 2027,
        }
      );
    }
  }

  return function getSigningInput(
    universe: GMUniverse,
    playerId: number
  ): AIPlayerSigningInput | null {
    const valuation = valuationsByPlayer.get(playerId);

    if (!valuation) {
      return null;
    }

    if (!canSignFreeAgent(universe, playerId).eligible) {
      return null;
    }

    const strengths = universe.teams.map(
      team =>
        evaluateTeamPositionStrength(
          team,
          universe,
          effectiveProjections
        )
    );

    const market = evaluateValuedPlayerMarket(
      universe,
      strengths,
      valuation
    );

    const needScoreByTeam = new Map<number, number>();

    for (const strength of strengths) {
      const fit = evaluateFreeAgentFit(
        market.position,
        valuation,
        strength
      );

      needScoreByTeam.set(
        strength.teamId,
        fit.needScore
      );
    }

    const preferredTeamId =
      market.preferredOffer?.teamId;

    return {
      playerId,
      marketYears: market.marketYears,
      marketAnnualSalaryMillions:
        market.marketAnnualSalaryMillions,
      projectedWar: market.projectedWar,
      needScore:
        preferredTeamId === undefined
          ? 0
          : needScoreByTeam.get(preferredTeamId) ?? 0,
      needScoreByTeam,
      projections: effectiveProjections,
      contextByTeam: market.contextByTeam,
    };
  };
}
