import { canSignFreeAgent } from "./canSignFreeAgent";
import {
  evaluateFreeAgentValue,
} from "./evaluateFreeAgentValue";
import {
  evaluateTeamPositionStrength,
} from "./evaluateTeamPositionStrength";
import {
  evaluateFreeAgentFit,
} from "./evaluateFreeAgentFit";

import type { GMUniverse } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import type {
  FreeAgentFitEvaluation,
} from "./evaluateFreeAgentFit";
import type {
  FreeAgentValuation,
} from "./evaluateFreeAgentValue";

export type AIFreeAgentTarget = {
  playerId: number;
  playerName: string;
  position: string;
  valuation: FreeAgentValuation;
  fit: FreeAgentFitEvaluation;
};

export type AIFreeAgentHistory = ReadonlyMap<number, number>;

export function rankAIFreeAgentTargets(
  universe: GMUniverse,
  teamId: number,
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWar: AIFreeAgentHistory
): AIFreeAgentTarget[] {
  const team = universe.teams.find(
    (entry) => entry.id === teamId
  );

  if (!team) {
    throw new Error(`AI GM team ${teamId} not found.`);
  }

  const teamStrength = evaluateTeamPositionStrength(
    team,
    universe,
    projections
  );

  const targets: AIFreeAgentTarget[] = [];

  for (const candidate of universe.freeAgentCandidates ?? []) {
    if (!canSignFreeAgent(universe, candidate.playerId).eligible) {
      continue;
    }

    const player = universe.players.find(
      (entry) => entry.id === candidate.playerId
    );

    if (!player || player.age === null) {
      continue;
    }

    const war2025_2026 = historicalWar.get(player.id);

    if (
      war2025_2026 === undefined ||
      !Number.isFinite(war2025_2026)
    ) {
      continue;
    }

    const valuation = evaluateFreeAgentValue(
      {
        playerId: player.id,
        age: player.age,
        position: player.position,
        war2025_2026,
      },
      projections
    );

    const fit = evaluateFreeAgentFit(
      player.position,
      valuation,
      teamStrength
    );

    targets.push({
      playerId: player.id,
      playerName: player.name,
      position: player.position,
      valuation,
      fit,
    });
  }

  return targets.sort(
    (a, b) =>
      b.fit.overallFitScore - a.fit.overallFitScore ||
      b.valuation.annualSurplusMillions -
        a.valuation.annualSurplusMillions ||
      a.playerId - b.playerId
  );
}
