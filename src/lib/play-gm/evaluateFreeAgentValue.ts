import { projectContract } from "../contractProjections";
import type { ContractProjection } from "../contractProjections";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";

export type FreeAgentValuationInput = {
  playerId: number;
  age: number;
  position: string;
  war2025_2026: number;
};

export type FreeAgentValuation = {
  playerId: number;
  projectedWar: number | null;
  projectedWarSource: "projection" | "historical-fallback";
  marketContract: ContractProjection;
  projectedWarPerMillion: number;
  estimatedAnnualValueMillions: number;
  annualSurplusMillions: number;
};

const WAR_MARKET_VALUE_MILLIONS = 8;

export function evaluateFreeAgentValue(
  player: FreeAgentValuationInput,
  projections: ReadonlyMap<number, PlayerWarProjection>
): FreeAgentValuation {
  if (
    !Number.isSafeInteger(player.playerId) ||
    player.playerId <= 0 ||
    !Number.isFinite(player.age) ||
    player.age <= 0 ||
    !Number.isFinite(player.war2025_2026)
  ) {
    throw new Error("Invalid free-agent valuation inputs.");
  }

  const marketContract = projectContract({
    age: player.age,
    position: player.position,
    war2025_2026: player.war2025_2026,
  });

  const projection = projections.get(player.playerId);

  // Historical WAR is only a fallback estimate when
  // a 2027 projection is unavailable.
  const projectedWar =
    projection?.projectedWar ??
    Math.max(0, player.war2025_2026 / 2);

  const projectedWarSource = projection
    ? "projection" as const
    : "historical-fallback" as const;

  const estimatedAnnualValueMillions =
    Math.round(
      Math.max(0, projectedWar) *
      WAR_MARKET_VALUE_MILLIONS *
      10
    ) / 10;

  const projectedWarPerMillion =
    Math.round(
      (projectedWar / marketContract.aavMillions) * 1000
    ) / 1000;

  const annualSurplusMillions =
    Math.round(
      (estimatedAnnualValueMillions -
        marketContract.aavMillions) *
      10
    ) / 10;

  return {
    playerId: player.playerId,
    projectedWar,
    projectedWarSource,
    marketContract,
    projectedWarPerMillion,
    estimatedAnnualValueMillions,
    annualSurplusMillions,
  };
}
