import type {
  GMPlayer,
  GMTeam,
  GMUniverse,
} from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";

export type PositionStrength = {
  position: string;
  playerCount: number;
  projectedWar: number;
  missingProjections: number;
};

export type TeamPositionStrength = {
  teamId: number;
  teamName: string;
  positions: PositionStrength[];
  totalProjectedWar: number;
};

const POSITIONS = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH", "SP", "RP", "P",
] as const;

function normalizePosition(position: string): string | null {
  const value = position.trim().toUpperCase();

  if (POSITIONS.some((p) => p === value)) {
    return value;
  }

  return null;
}

export function evaluateTeamPositionStrength(
  team: GMTeam,
  universe: GMUniverse,
  projections: ReadonlyMap<number, PlayerWarProjection>
): TeamPositionStrength {
  const rosterIds = new Set(team.playerIds);

  const roster = universe.players.filter(
    (player: GMPlayer) =>
      rosterIds.has(player.id) &&
      player.organizationId === team.id &&
      player.onFortyMan &&
      player.rosterStatus !== "designated-for-assignment"
  );

  const positions = new Map<string, PositionStrength>();

  for (const position of POSITIONS) {
    positions.set(position, {
      position,
      playerCount: 0,
      projectedWar: 0,
      missingProjections: 0,
    });
  }

  for (const player of roster) {
    const position = normalizePosition(player.position);

    if (!position) continue;

    const strength = positions.get(position)!;
    strength.playerCount += 1;

    const projection = projections.get(player.id);

    if (!projection || !Number.isFinite(projection.projectedWar)) {
      strength.missingProjections += 1;
      continue;
    }

    strength.projectedWar += projection.projectedWar;
  }

  const results = Array.from(positions.values()).map(
    (position) => ({
      ...position,
      projectedWar: Number(position.projectedWar.toFixed(2)),
    })
  );

  return {
    teamId: team.id,
    teamName: team.name,
    positions: results,
    totalProjectedWar: Number(
      results.reduce(
        (sum, position) => sum + position.projectedWar,
        0
      ).toFixed(2)
    ),
  };
}
