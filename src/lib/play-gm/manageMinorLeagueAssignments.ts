import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
  createMinorLeagueSimulationState,
  type GMMinorLeagueLevel,
  type GMMinorLeagueAssignment,
} from "./minorLeagueSimulationTypes";

export function getMinorLeagueLevelFromSportId(
  sportId: number
): GMMinorLeagueLevel | null {
  switch (sportId) {
    case 11: return "AAA";
    case 12: return "AA";
    case 13: return "High-A";
    case 14: return "Single-A";
    default: return null;
  }
}

export function isMinorLeagueAssignmentEligible(
  player: GMPlayer
): boolean {
  return (
    player.organizationId !== null &&
    !player.onActiveRoster &&
    player.rosterStatus === "minor-league"
  );
}

export function estimateMinorLeagueLevel(
  player: GMPlayer
): GMMinorLeagueLevel {
  if (
    player.minorLeagueLevel &&
    GM_MINOR_LEAGUE_LEVELS.includes(
      player.minorLeagueLevel
    )
  ) {
    return player.minorLeagueLevel;
  }

  if (player.onFortyMan) return "AAA";

  const age = player.age;

  if (
    age === null ||
    !Number.isFinite(age)
  ) return "Single-A";

  if (age >= 25) return "AAA";
  if (age >= 22) return "AA";
  if (age >= 20) return "High-A";

  return "Single-A";
}

export function synchronizeMinorLeagueAssignments(
  universe: GMUniverse
): GMUniverse {
  const existing = universe.minorLeagueSimulation;

  if (
    existing &&
    existing.season !== universe.season
  ) {
    throw new Error(
      "Minor league season rollover required."
    );
  }

  const state =
    existing ??
    createMinorLeagueSimulationState(
      universe.season,
      universe.currentDate
    );

  const previous = new Map(
    state.assignments.map(
      assignment => [
        assignment.playerId,
        assignment
      ]
    )
  );

  const organizations = new Set(
    universe.teams.map(team => team.id)
  );

  const assignments: GMMinorLeagueAssignment[] = [];

  for (const player of universe.players) {
    const prior = previous.get(player.id);

    // Preserve affiliate placement during injuries,
    // without assigning injured MLB players to affiliates.
    if (
      player.rosterStatus === "injured" &&
      !player.onActiveRoster &&
      prior &&
      prior.organizationId === player.organizationId &&
      organizations.has(prior.organizationId)
    ) {
      assignments.push(prior);
      continue;
    }

    if (
      !isMinorLeagueAssignmentEligible(player)
    ) continue;

    const organizationId = player.organizationId!;

    if (!organizations.has(organizationId)) {
      throw new Error(
        "Invalid minor league organization."
      );
    }

    if (
      prior &&
      prior.organizationId === organizationId
    ) {
      assignments.push(prior);
      continue;
    }

    assignments.push({
      playerId: player.id,
      organizationId,
      level:
        prior?.level ??
        estimateMinorLeagueLevel(player),
      assignedDate: universe.currentDate,
    });
  }

  assignments.sort(
    (a, b) => a.playerId - b.playerId
  );

  if (
    existing &&
    JSON.stringify(assignments) ===
      JSON.stringify(existing.assignments)
  ) {
    return universe;
  }

  return {
    ...universe,
    minorLeagueSimulation: {
      ...state,
      assignments,
    },
  };
}

export function getMinorLeagueAssignment(
  universe: GMUniverse,
  playerId: number
): GMMinorLeagueAssignment | null {
  const assignment =
    universe.minorLeagueSimulation?.assignments.find(
      item => item.playerId === playerId
    );

  return assignment ? { ...assignment } : null;
}
