import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import type {
  AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";
import {
  getMinimumRosterPositionDepth,
} from "./getMinimumRosterPositionDepth";

function positionGroup(position: string): string {
  const normalized = position.trim().toUpperCase();

  if (["LF", "CF", "RF", "OF"].includes(normalized)) {
    return "OF";
  }

  return normalized === "CP" ? "RP" : normalized;
}

function matchesPosition(
  position: string,
  group: string
): boolean {
  const normalized = positionGroup(position);

  if (group === "P") {
    return ["SP", "RP", "P"].includes(normalized);
  }

  if (group === "IF") {
    return ["1B", "2B", "3B", "SS", "IF"].includes(
      normalized
    );
  }

  return normalized === group;
}

export function estimateOutrightMLBReturnProbability(
  universe: GMUniverse,
  playerId: number,
  teamId: number,
  projectedWar: number | null
): number | null {
  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error("Invalid outright context ownership.");
  }

  if (projectedWar === null) return null;

  if (!Number.isFinite(projectedWar)) {
    throw new Error("Invalid projected WAR.");
  }

  const group = positionGroup(player.position);

  const minimumDepth = Math.max(
    1,
    getMinimumRosterPositionDepth(group)
  );

  const depth = universe.players.filter(
    entry =>
      entry.id !== playerId &&
      entry.organizationId === teamId &&
      team.playerIds.includes(entry.id) &&
      entry.onFortyMan &&
      entry.rosterStatus !== "designated-for-assignment" &&
      matchesPosition(entry.position, group)
  ).length;

  const depthPressure = Math.min(
    2,
    depth / minimumDepth
  );

  const performance = Math.max(
    -1,
    Math.min(3, projectedWar)
  );

  const probability =
    0.55 +
    performance * 0.15 -
    depthPressure * 0.25;

  return Number(
    Math.max(0.05, Math.min(0.95, probability))
      .toFixed(3)
  );
}

export function buildAIOutrightDecisionContextProvider(
  valuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  salaryRiskByPlayer: ReadonlyMap<number, number | null>
    = new Map()
) {
  const valuationsByPlayer = new Map<
    number,
    FreeAgentValuation
  >();

  const effectiveProjections = new Map(projections);

  for (const valuation of valuations) {
    if (valuationsByPlayer.has(valuation.playerId)) {
      throw new Error("Duplicate outright market valuation.");
    }

    valuationsByPlayer.set(
      valuation.playerId,
      valuation
    );

    const existing =
      effectiveProjections.get(valuation.playerId);

    if (
      (!existing ||
        !Number.isFinite(existing.projectedWar)) &&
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

  return function getOutrightContext(
    universe: GMUniverse,
    playerId: number,
    teamId: number
  ): AIOutrightDecisionContext {
    const projection =
      effectiveProjections.get(playerId);

    const projectedWar =
      projection &&
      Number.isFinite(projection.projectedWar)
        ? projection.projectedWar
        : null;

    const mlbReturnProbability =
      estimateOutrightMLBReturnProbability(
        universe,
        playerId,
        teamId,
        projectedWar
      );

    const valuation =
      valuationsByPlayer.get(playerId);

    let marketAnnualSalaryMillions: number | null = null;

    if (valuation) {
      const aav = valuation.marketContract.aavMillions;

      if (!Number.isFinite(aav) || aav <= 0) {
        throw new Error("Invalid outright market contract.");
      }

      marketAnnualSalaryMillions = aav;
    }

    const guaranteedSalaryAtRiskMillions =
      salaryRiskByPlayer.get(playerId) ?? null;

    if (
      guaranteedSalaryAtRiskMillions !== null &&
      (
        !Number.isFinite(guaranteedSalaryAtRiskMillions) ||
        guaranteedSalaryAtRiskMillions < 0
      )
    ) {
      throw new Error("Invalid guaranteed salary exposure.");
    }

    return {
      projectedWar,
      marketAnnualSalaryMillions,
      mlbReturnProbability,
      guaranteedSalaryAtRiskMillions,
    };
  };
}
