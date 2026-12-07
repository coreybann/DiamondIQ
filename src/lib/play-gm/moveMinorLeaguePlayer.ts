import type {
  GMUniverse,
} from "./universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
  type GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "./manageMinorLeagueAssignments";

import {
  isMinorLeaguePlayerAvailable,
} from "./allocateMinorLeaguePlayingTime";

export function moveMinorLeaguePlayer(
  universe: GMUniverse,
  organizationId: number,
  playerId: number,
  destination: GMMinorLeagueLevel
): GMUniverse {
  if (!GM_MINOR_LEAGUE_LEVELS.includes(destination)) {
    throw new Error("Invalid destination affiliate.");
  }

  const synchronized =
    synchronizeMinorLeagueAssignments(universe);

  const state = synchronized.minorLeagueSimulation!;

  const team = synchronized.teams.find(
    team => team.id === organizationId
  );

  if (!team) {
    throw new Error("Unknown organization.");
  }

  const player = synchronized.players.find(
    player => player.id === playerId
  );

  if (
    !player ||
    player.organizationId !== organizationId ||
    !team.playerIds.includes(playerId)
  ) {
    throw new Error(
      "Player does not belong to this organization."
    );
  }

  if (
    !isMinorLeaguePlayerAvailable(
      synchronized,
      player
    )
  ) {
    throw new Error(
      "Player is unavailable for minor league movement."
    );
  }

  const assignment = state.assignments.find(
    assignment => assignment.playerId === playerId
  );

  if (
    !assignment ||
    assignment.organizationId !== organizationId
  ) {
    throw new Error("Player has no valid affiliate assignment.");
  }

  if (assignment.assignedDate > synchronized.currentDate) {
    throw new Error("Affiliate assignment date is invalid.");
  }

  if (assignment.level === destination) {
    throw new Error("Player is already at this affiliate.");
  }

  const previousLevel = assignment.level;

  const previousIndex =
    GM_MINOR_LEAGUE_LEVELS.indexOf(previousLevel);

  const destinationIndex =
    GM_MINOR_LEAGUE_LEVELS.indexOf(destination);

  const action =
    destinationIndex < previousIndex
      ? "Promoted"
      : "Demoted";

  const transactionId = [
    "minor-league-movement",
    synchronized.season,
    synchronized.currentDate,
    organizationId,
    playerId,
    previousLevel,
    destination,
    synchronized.transactions.length,
  ].join(":");

  return {
    ...synchronized,

    players: synchronized.players.map(record =>
      record.id === playerId
        ? {
            ...record,
            minorLeagueLevel: destination,
          }
        : record
    ),

    minorLeagueSimulation: {
      ...state,

      assignments: state.assignments.map(record =>
        record.playerId === playerId
          ? {
              ...record,
              level: destination,
              assignedDate: synchronized.currentDate,
            }
          : record
      ),
    },

    transactions: [
      ...synchronized.transactions,
      {
        id: transactionId,
        date: synchronized.currentDate,
        type: "roster-move",
        teamIds: [organizationId],
        playerIds: [playerId],
        description:
          action + " " + player.name +
          " from " + previousLevel +
          " to " + destination + ".",
      },
    ],
  };
}

export function moveHumanMinorLeaguePlayer(
  universe: GMUniverse,
  humanTeamId: number,
  organizationId: number,
  playerId: number,
  destination: GMMinorLeagueLevel
): GMUniverse {
  if (organizationId !== humanTeamId) {
    throw new Error(
      "Human GM cannot manage another organization."
    );
  }

  if (
    universe.managementResponsibilitySettings &&
    (
      universe.managementResponsibilitySettings
        .humanTeamId !== humanTeamId ||
      universe.managementResponsibilitySettings
        .assignments.rosterManagement !== "manual"
    )
  ) {
    throw new Error(
      "Manual roster management is not authorized."
    );
  }

  return moveMinorLeaguePlayer(
    universe,
    organizationId,
    playerId,
    destination
  );
}
