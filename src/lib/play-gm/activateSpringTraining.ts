import type { GMUniverse } from "./universeTypes";

export function activateSpringTraining(
  universe: GMUniverse
): GMUniverse {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status !== "scheduled" ||
    universe.currentDate < spring.startDate
  ) {
    return universe;
  }

  if (universe.currentDate >= spring.endDate) {
    throw new Error("Spring training activation window has expired.");
  }

  return {
    ...universe,
    springTraining: {
      ...spring,
      status: "active",
      camps: spring.camps.map(camp => ({
        ...camp,
        roster: camp.roster
          .filter(entry => {
            const player = universe.players.find(
              player => player.id === entry.playerId
            );

            const team = universe.teams.find(
              team => team.id === camp.teamId
            );

            return (
              player &&
              team &&
              entry.teamId === camp.teamId &&
              player.organizationId === camp.teamId &&
              team.playerIds.includes(player.id) &&
              player.rosterStatus !== "free-agent" &&
              player.rosterStatus !== "designated-for-assignment" &&
              !(universe.dfaRecords ?? []).some(
                record =>
                  record.playerId === player.id &&
                  record.resolvedDate === null
              )
            );
          })
          .map(entry =>
            entry.status === "invited"
              ? {
                  ...entry,
                  status: "in-camp" as const,
                }
              : entry
          ),
      })),
    },
  };
}
