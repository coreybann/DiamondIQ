import type { GMUniverse } from "./universeTypes";
import { evaluateActiveRosterRemoval } from "./evaluateActiveRosterRemoval";
import { validateUniverseRosters } from "./validateUniverseRosters";

export function removeActiveRosterPlayer(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMUniverse {
  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const eligibility = evaluateActiveRosterRemoval(
    universe,
    teamId,
    playerId
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const team = universe.teams.find(
    entry => entry.id === teamId
  )!;

  const updated: GMUniverse = {
    ...universe,
    players: universe.players.map(entry =>
      entry.id === playerId
        ? {
            ...entry,
            rosterStatus: "40-man" as const,
            onActiveRoster: false,
          }
        : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          `${team.name} removed ${player.name} ` +
          `from the MLB active roster.`,
      },
    ],
  };

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
