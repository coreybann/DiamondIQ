import { runAILeagueSigningRound } from "./runAILeagueSigningRound";
import { buildAILeagueSigningInputProvider } from "./buildAILeagueSigningInputProvider";
import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";

export function runDynamicAILeagueSigningRound(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  const getSigningInput =
    buildAILeagueSigningInputProvider(
      valuations,
      projections
    );

  return runAILeagueSigningRound(
    universe,
    humanTeamId,
    getSigningInput
  );
}
