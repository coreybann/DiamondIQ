import type { GMUniverse } from "./universeTypes";

export function reassignSpringTrainingPlayer(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMUniverse {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status !== "active" ||
    universe.currentDate < spring.startDate ||
    universe.currentDate >= spring.endDate
  ) {
    throw new Error("Spring training roster cuts are unavailable.");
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
    throw new Error("Invalid team, player, or camp.");
  }

  if (camp.openingDayRosterFinalized) {
    throw new Error("Opening Day roster is already finalized.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error("Player belongs to another organization.");
  }

  if (
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment" ||
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    throw new Error("Player has an incompatible roster status.");
  }

  if (player.rosterStatus === "injured") {
    throw new Error("Injured player requires separate roster review.");
  }

  const entry = camp.roster.find(
    entry => entry.playerId === playerId
  );

  if (
    !entry ||
    entry.teamId !== teamId ||
    entry.status !== "in-camp"
  ) {
    throw new Error("Player is not eligible for camp reassignment.");
  }

  if (
    player.onFortyMan ||
    player.onActiveRoster ||
    player.rosterStatus !== "minor-league" ||
    entry.invitationType !== "non-roster"
  ) {
    throw new Error(
      "Player requires a separate MLB roster assignment decision."
    );
  }

  return {
    ...universe,
    springTraining: {
      ...spring,
      camps: spring.camps.map(camp =>
        camp.teamId === teamId
          ? {
              ...camp,
              roster: camp.roster.map(entry =>
                entry.playerId === playerId
                  ? {
                      ...entry,
                      status: "reassigned" as const,
                      decisionDate: universe.currentDate,
                    }
                  : entry
              ),
            }
          : camp
      ),
    },
  };
}
