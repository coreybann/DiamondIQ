import type { GMUniverse } from "./universeTypes";
import {
  evaluateFreeAgentValue,
  type FreeAgentValuation,
} from "./evaluateFreeAgentValue";
import type {
  PlayerWarProjection,
} from "./loadPlayerWarProjections";

export function buildOutrightMarketValuations(
  universe: GMUniverse,
  existingValuations: readonly FreeAgentValuation[],
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWarByPlayer: ReadonlyMap<number, number>
) {
  const valuations = new Map<number, FreeAgentValuation>();

  for (const valuation of existingValuations) {
    if (valuations.has(valuation.playerId)) {
      throw new Error("Duplicate outright market valuation.");
    }

    valuations.set(valuation.playerId, valuation);
  }

  const generatedPlayerIds: number[] = [];
  const missingPlayerIds: number[] = [];

  const playerIds = new Set(
    (universe.dfaRecords ?? [])
      .filter(
        record =>
          record.status === "pending" ||
          record.status === "on-waivers" ||
          record.status === "cleared-waivers"
      )
      .map(record => record.playerId)
  );

  for (const playerId of playerIds) {
    if (valuations.has(playerId)) continue;

    const player = universe.players.find(
      entry => entry.id === playerId
    );

    const historicalWar =
      historicalWarByPlayer.get(playerId);

    if (
      !player ||
      player.age === null ||
      !Number.isFinite(player.age) ||
      player.age <= 0 ||
      !player.position.trim() ||
      historicalWar === undefined ||
      !Number.isFinite(historicalWar)
    ) {
      missingPlayerIds.push(playerId);
      continue;
    }

    const projection = projections.get(playerId);

    if (
      projection &&
      !Number.isFinite(projection.projectedWar)
    ) {
      missingPlayerIds.push(playerId);
      continue;
    }

    const valuation = evaluateFreeAgentValue(
      {
        playerId,
        age: player.age,
        position: player.position,
        war2025_2026: historicalWar,
      },
      projections
    );

    valuations.set(playerId, valuation);
    generatedPlayerIds.push(playerId);
  }

  return {
    valuations: [...valuations.values()],
    generatedPlayerIds,
    missingPlayerIds,
  };
}
