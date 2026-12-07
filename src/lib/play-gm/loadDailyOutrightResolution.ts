import type { GMUniverse } from "./universeTypes";
import {
  loadLeagueHistoricalWar,
} from "./loadLeagueHistoricalWar";
import {
  runDailyOutrightResolution,
} from "./runDailyOutrightResolution";

type Inputs = Parameters<typeof runDailyOutrightResolution>;

export async function loadDailyOutrightResolution(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: Inputs[2],
  projections: Inputs[3],
  protections: Inputs[5],
  payrollInclusionByPlayer: Inputs[6] = new Map()
) {
  if (
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human-controlled team.");
  }

  const historicalWarByPlayer =
    await loadLeagueHistoricalWar(universe.season);

  const result = runDailyOutrightResolution(
    universe,
    humanTeamId,
    valuations,
    projections,
    historicalWarByPlayer,
    protections,
    payrollInclusionByPlayer
  );

  return {
    ...result,
    historicalWarPlayerCount: historicalWarByPlayer.size,
  };
}
