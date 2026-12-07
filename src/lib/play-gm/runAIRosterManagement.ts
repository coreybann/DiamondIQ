import {
  getAutomaticManagementTeamIds,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import { getSeasonalRosterLimits } from "./getSeasonalRosterLimits";
import { evaluateSeasonalRosterActivation } from "./evaluateSeasonalRosterActivation";
import { activateRosterPlayer } from "./activateRosterPlayer";

export function runAIRosterManagement(
  universe: GMUniverse,
  humanTeamId: number,
  openingDay: string,
  regularSeasonEnd: string,
  projections: ReadonlyMap<number, { projectedWar: number }>
) {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Human-controlled organization not found.");
  }

  const limits = getSeasonalRosterLimits(
    universe.currentDate,
    openingDay,
    regularSeasonEnd
  );

  let current = universe;
  let activations = 0;

  if (!limits.inRegularSeason) {
    return { universe: current, activations };
  }

  const automaticTeamIds = new Set(
    getAutomaticManagementTeamIds(
      universe,
      humanTeamId,
      "rosterManagement"
    )
  );

  for (const team of universe.teams) {
    if (
      !automaticTeamIds.has(team.id)
    ) continue;

    const candidates = current.players
      .filter(player =>
        player.organizationId === team.id &&
        player.onFortyMan &&
        !player.onActiveRoster
      )
      .sort((a, b) => {
        const aWar = projections.get(a.id)?.projectedWar;
        const bWar = projections.get(b.id)?.projectedWar;

        const aScore =
          typeof aWar === "number" && Number.isFinite(aWar)
            ? aWar : -Infinity;

        const bScore =
          typeof bWar === "number" && Number.isFinite(bWar)
            ? bWar : -Infinity;

        if (aScore !== bScore) {
          return bScore > aScore ? 1 : -1;
        }

        return a.id - b.id;
      });

    for (const player of candidates) {
      const activeCount = current.players.filter(
        entry =>
          entry.organizationId === team.id &&
          entry.onActiveRoster
      ).length;

      if (activeCount >= limits.activeRosterLimit) {
        break;
      }

      const eligibility = evaluateSeasonalRosterActivation(
        current,
        team.id,
        player.id,
        openingDay,
        regularSeasonEnd
      );

      if (!eligibility.eligible) continue;

      current = activateRosterPlayer(
        current,
        team.id,
        player.id,
        limits.activeRosterLimit
      );

      activations++;
    }
  }

  return {
    universe: current,
    activations,
  };
}
