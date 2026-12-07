import type { GMUniverse } from "./universeTypes";
import { runAIArbitrationRound } from "./runAIArbitrationRound";
import { loadArbitrationContractControls } from "./loadArbitrationContractControls";

export function runScheduledAIArbitration(
  universe: GMUniverse,
  humanTeamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>,
  tenderDeadline: string | null
) {
  if (
    !tenderDeadline ||
    universe.currentDate !== tenderDeadline
  ) {
    return {
      universe,
      executed: false,
      summary: {
        candidates: 0,
        tendered: 0,
        nonTendered: 0,
        requiresReview: 0,
        decisionsRecorded: 0,
      },
    };
  }

  const controls =
    loadArbitrationContractControls(universe);

  const result = runAIArbitrationRound(
    universe,
    humanTeamId,
    controls,
    projections
  );

  return {
    ...result,
    executed: true,
  };
}
