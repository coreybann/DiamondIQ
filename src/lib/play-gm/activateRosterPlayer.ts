import type { GMUniverse } from "./universeTypes";
import { evaluateActiveRosterEligibility } from "./evaluateActiveRosterEligibility";
import { validateUniverseRosters } from "./validateUniverseRosters";

export function activateRosterPlayer(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  activeRosterLimit: number = 26
): GMUniverse {
  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  const eligibility = evaluateActiveRosterEligibility(
    universe,
    teamId,
    playerId,
    activeRosterLimit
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
            rosterStatus: "active" as const,
            onActiveRoster: true,
            ...(entry.minorLeagueOptions?.lastOptionalAssignmentDate &&
                !entry.minorLeagueOptions.lastRecallDate
              ? {
                  minorLeagueOptions: {
                    ...entry.minorLeagueOptions,
                    lastRecallDate: universe.currentDate,
                  },
                }
              : {}),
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
          `${team.name} activated ${player.name} ` +
          `to the MLB active roster.`,
      },
    ],
  };

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}
