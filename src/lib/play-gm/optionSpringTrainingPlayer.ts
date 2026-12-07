import type { GMUniverse } from "./universeTypes";
import { assignPlayerToMinorLeagues } from "./assignPlayerToMinorLeagues";

export function optionSpringTrainingPlayer(
  ...args: Parameters<typeof assignPlayerToMinorLeagues>
): GMUniverse {
  const [universe, teamId, playerId] = args;

  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status !== "active" ||
    universe.currentDate < spring.startDate ||
    universe.currentDate >= spring.endDate
  ) {
    throw new Error("Spring training optional assignments are unavailable.");
  }

  const camp = spring.camps.find(
    entry => entry.teamId === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const entry = camp?.roster.find(
    entry => entry.playerId === playerId
  );

  if (
    !camp ||
    camp.openingDayRosterFinalized ||
    !player ||
    player.organizationId !== teamId ||
    !player.onFortyMan ||
    !entry ||
    entry.teamId !== teamId ||
    entry.invitationType !== "forty-man" ||
    entry.status !== "in-camp"
  ) {
    throw new Error("Player is not eligible for a spring training optional assignment.");
  }

  const updated = assignPlayerToMinorLeagues(...args);

  const assigned = updated.players.find(
    entry => entry.id === playerId
  );

  if (
    !assigned ||
    assigned.organizationId !== teamId ||
    !assigned.onFortyMan ||
    assigned.onActiveRoster ||
    assigned.rosterStatus !== "minor-league"
  ) {
    throw new Error("Optional assignment did not produce a valid roster state.");
  }

  return {
    ...updated,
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
                      status: "optioned" as const,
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
