import type { GMUniverse } from "./universeTypes";
import type {
  GMSpringTrainingRosterEntry,
} from "./springTrainingTypes";

export function inviteSpringTrainingPlayer(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMUniverse {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status === "completed" ||
    universe.currentDate >= spring.endDate
  ) {
    throw new Error("Spring training invitations are unavailable.");
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const camp = spring.camps.find(
    entry => entry.teamId === teamId
  );

  if (!team || !player || !camp) {
    throw new Error("Invalid team, player, or spring training camp.");
  }

  if (camp.openingDayRosterFinalized) {
    throw new Error("Opening Day roster has already been finalized.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error("Player belongs to another organization.");
  }

  if (
    player.onFortyMan ||
    player.onActiveRoster ||
    player.rosterStatus !== "minor-league"
  ) {
    throw new Error("Player is not eligible for a non-roster invitation.");
  }

  if (
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an unresolved DFA assignment.");
  }

  if (
    spring.camps.some(entry =>
      entry.roster.some(
        invite => invite.playerId === playerId
      )
    )
  ) {
    throw new Error("Player already has a spring training roster entry.");
  }

  const invitation: GMSpringTrainingRosterEntry = {
    playerId,
    teamId,
    invitationType: "non-roster",
    status: universe.currentDate >= spring.startDate
      ? "in-camp"
      : "invited",
    invitationDate: universe.currentDate,
    decisionDate: null,
  };

  return {
    ...universe,
    springTraining: {
      ...spring,
      camps: spring.camps.map(entry =>
        entry.teamId === teamId
          ? {
              ...entry,
              roster: [...entry.roster, invitation],
            }
          : entry
      ),
    },
  };
}
