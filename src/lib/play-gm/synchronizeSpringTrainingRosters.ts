import type { GMUniverse } from "./universeTypes";
import { honorMinorLeagueSpringInvitations } from "./honorMinorLeagueSpringInvitations";
import type {
  GMSpringTrainingRosterEntry,
} from "./springTrainingTypes";

export function synchronizeSpringTrainingRosters(
  universe: GMUniverse
): GMUniverse {
  universe = honorMinorLeagueSpringInvitations(universe);

  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status === "completed" ||
    universe.currentDate >= spring.endDate
  ) {
    return universe;
  }

  const players = new Map(
    universe.players.map(player => [player.id, player])
  );

  const pendingDFA = new Set(
    (universe.dfaRecords ?? [])
      .filter(record => record.resolvedDate === null)
      .map(record => record.playerId)
  );

  let changed = false;

  const camps = spring.camps.map(camp => {
    if (camp.openingDayRosterFinalized) {
      return camp;
    }

    const team = universe.teams.find(
      entry => entry.id === camp.teamId
    );

    if (!team) {
      throw new Error("Spring training camp has an invalid organization.");
    }

    const roster: GMSpringTrainingRosterEntry[] = [];
    const included = new Set<number>();

    for (const entry of camp.roster) {
      const player = players.get(entry.playerId);

      if (
        !player ||
        player.organizationId !== team.id ||
        entry.teamId !== team.id ||
        !team.playerIds.includes(player.id) ||
        player.rosterStatus === "free-agent" ||
        player.rosterStatus === "designated-for-assignment" ||
        pendingDFA.has(player.id) ||
        included.has(player.id)
      ) {
        changed = true;
        continue;
      }

      included.add(player.id);

      if (
        player.onFortyMan &&
        entry.invitationType === "non-roster"
      ) {
        roster.push({
          ...entry,
          invitationType: "forty-man",
        });

        changed = true;
      } else {
        roster.push(entry);
      }
    }

    for (const playerId of team.playerIds) {
      const player = players.get(playerId);

      if (
        !player ||
        player.organizationId !== team.id ||
        !player.onFortyMan ||
        player.rosterStatus === "free-agent" ||
        player.rosterStatus === "designated-for-assignment" ||
        pendingDFA.has(playerId) ||
        included.has(playerId)
      ) {
        continue;
      }

      roster.push({
        playerId,
        teamId: team.id,
        invitationType: "forty-man",
        status: spring.status === "active"
          ? "in-camp"
          : "invited",
        invitationDate: universe.currentDate,
        decisionDate: null,
      });

      included.add(playerId);
      changed = true;
    }

    return {
      ...camp,
      roster,
    };
  });

  if (!changed) {
    return universe;
  }

  return {
    ...universe,
    springTraining: {
      ...spring,
      camps,
    },
  };
}
