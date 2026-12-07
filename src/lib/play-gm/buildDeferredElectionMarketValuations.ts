import type { GMUniverse } from "./universeTypes";
import {
  evaluateFreeAgentValue,
} from "./evaluateFreeAgentValue";

type Valuation = ReturnType<typeof evaluateFreeAgentValue>;

type Projections = Parameters<
  typeof evaluateFreeAgentValue
>[1];

export function buildDeferredElectionMarketValuations(
  universe: GMUniverse,
  existingValuations: readonly Valuation[],
  projections: Projections,
  historicalWarByPlayer: ReadonlyMap<number, number>
) {
  const valuations = new Map<number, Valuation>();

  for (const valuation of existingValuations) {
    if (valuations.has(valuation.playerId)) {
      throw new Error("Duplicate player market valuation.");
    }

    valuations.set(valuation.playerId, valuation);
  }

  const generatedPlayerIds: number[] = [];
  const missingPlayerIds: number[] = [];
  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (playerIds.has(player.id)) {
      throw new Error("Duplicate league player ID.");
    }

    playerIds.add(player.id);

    if (
      player.assignmentRights
        ?.deferredOutrightElection?.status !== "pending"
    ) {
      continue;
    }

    if (valuations.has(player.id)) {
      continue;
    }

    const historicalWar = historicalWarByPlayer.get(
      player.id
    );

    if (
      player.age === null ||
      !Number.isFinite(player.age) ||
      player.age <= 0 ||
      !player.position.trim() ||
      historicalWar === undefined ||
      !Number.isFinite(historicalWar)
    ) {
      missingPlayerIds.push(player.id);
      continue;
    }

    const projection = projections.get(player.id);

    if (
      projection &&
      !Number.isFinite(projection.projectedWar)
    ) {
      missingPlayerIds.push(player.id);
      continue;
    }

    const valuation = evaluateFreeAgentValue(
      {
        playerId: player.id,
        age: player.age,
        position: player.position,
        war2025_2026: historicalWar,
      },
      projections
    );

    valuations.set(player.id, valuation);
    generatedPlayerIds.push(player.id);
  }

  return {
    valuations: [...valuations.values()],
    generatedPlayerIds,
    missingPlayerIds,
  };
}
