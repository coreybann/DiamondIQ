import type { GMUniverse } from "./universeTypes";
import type {
  GMSpringTrainingState,
  GMSpringTrainingTeamCamp,
} from "./springTrainingTypes";

export function initializeSpringTraining(
  universe: GMUniverse,
  startDate: string,
  endDate: string
): GMUniverse {
  if (
    universe.springTraining?.season === universe.season
  ) {
    return universe;
  }

  for (const date of [startDate, endDate]) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    ) {
      throw new Error("Invalid spring training date.");
    }
  }

  if (
    startDate >= endDate ||
    Number(startDate.slice(0, 4)) !== universe.season ||
    Number(endDate.slice(0, 4)) !== universe.season
  ) {
    throw new Error("Invalid spring training calendar.");
  }

  if (universe.currentDate >= endDate) {
    throw new Error("Spring training has already ended.");
  }

  if (
    universe.teams.length !== 30 ||
    new Set(universe.teams.map(team => team.id)).size !== 30
  ) {
    throw new Error("Spring training requires 30 unique MLB organizations.");
  }

  const active = universe.currentDate >= startDate;

  const camps: GMSpringTrainingTeamCamp[] =
    universe.teams.map(team => ({
      teamId: team.id,
      openingDayRosterFinalized: false,
      roster: universe.players
        .filter(player =>
          player.organizationId === team.id &&
          team.playerIds.includes(player.id) &&
          player.onFortyMan &&
          player.rosterStatus !== "free-agent" &&
          player.rosterStatus !== "designated-for-assignment" &&
          !(universe.dfaRecords ?? []).some(
            record =>
              record.playerId === player.id &&
              record.resolvedDate === null
          )
        )
        .sort((a, b) => a.id - b.id)
        .map(player => ({
          playerId: player.id,
          teamId: team.id,
          invitationType: "forty-man" as const,
          status: active
            ? "in-camp" as const
            : "invited" as const,
          invitationDate: universe.currentDate,
          decisionDate: null,
        })),
    }));

  const springTraining: GMSpringTrainingState = {
    season: universe.season,
    startDate,
    endDate,
    status: active ? "active" : "scheduled",
    camps,
  };

  return {
    ...universe,
    springTraining,
  };
}
