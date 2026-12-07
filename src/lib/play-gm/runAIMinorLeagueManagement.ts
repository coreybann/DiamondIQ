import type {
  GMUniverse,
} from "./universeTypes";

import {
  type GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "./manageMinorLeagueAssignments";

import {
  getMinorLeagueMovementRecommendations,
} from "./evaluateMinorLeagueMovement";

import {
  moveMinorLeaguePlayer,
} from "./moveMinorLeaguePlayer";

import {
  GM_MINOR_LEAGUE_LEVELS,
} from "./minorLeagueSimulationTypes";

import {
  isMinorLeaguePlayingDay,
} from "./minorLeagueCalendar";

export type GMAIMinorLeagueMove = {
  playerId: number;
  organizationId: number;
  previousLevel: GMMinorLeagueLevel;
  destination: GMMinorLeagueLevel;
  action: "promote" | "demote";
};

export type GMAIMinorLeagueManagementResult = {
  universe: GMUniverse;
  reviewed: boolean;
  organizationsReviewed: number;
  promotions: number;
  demotions: number;
  moves: GMAIMinorLeagueMove[];
};

export function runAIMinorLeagueManagement(
  universe: GMUniverse,
  humanTeamId: number
): GMAIMinorLeagueManagementResult {
  const result: GMAIMinorLeagueManagementResult = {
    universe,
    reviewed: false,
    organizationsReviewed: 0,
    promotions: 0,
    demotions: 0,
    moves: [],
  };

  if (
    !universe.teams.some(team => team.id === humanTeamId)
  ) {
    throw new Error("Invalid human organization.");
  }

  const settings =
    universe.managementResponsibilitySettings;

  if (
    settings &&
    settings.humanTeamId !== humanTeamId
  ) {
    throw new Error("Human organization settings mismatch.");
  }

  const date = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !==
      universe.currentDate
  ) {
    throw new Error("Invalid minor league review date.");
  }

  // Review affiliate assignments once per week.
  if (date.getUTCDay() !== 2) {
    return result;
  }

  const playingLevels = new Set(
    GM_MINOR_LEAGUE_LEVELS.filter(level =>
      isMinorLeaguePlayingDay(
        universe.currentDate,
        universe.season,
        level
      )
    )
  );

  if (playingLevels.size === 0) {
    return result;
  }

  let current =
    synchronizeMinorLeagueAssignments(universe);

  result.reviewed = true;

  const teams = [...current.teams].sort(
    (a, b) => a.id - b.id
  );

  for (const team of teams) {
    if (
      team.id === humanTeamId &&
      settings?.assignments.rosterManagement !==
        "automatic"
    ) {
      continue;
    }

    result.organizationsReviewed++;

    const alreadyMoved = current.transactions.filter(
      transaction =>
        transaction.date === current.currentDate &&
        transaction.id.startsWith(
          "minor-league-movement:"
        ) &&
        transaction.teamIds.includes(team.id)
    );

    const movedIds = new Set(
      alreadyMoved.flatMap(
        transaction => transaction.playerIds
      )
    );

    let remainingMoves = Math.max(
      0, 3 - alreadyMoved.length
    );

    if (remainingMoves === 0) continue;

    const recommendations =
      getMinorLeagueMovementRecommendations(
        current,
        team.id
      )
      .filter(
        recommendation =>
          (
            recommendation.recommendation === "promote" ||
            recommendation.recommendation === "demote"
          ) &&
          recommendation.recommendedLevel !== "MLB" &&
          recommendation.sufficientSample &&
          !movedIds.has(recommendation.playerId) &&
          playingLevels.has(recommendation.currentLevel)
      )
      .sort(
        (a, b) =>
          Number(b.confidence === "high") -
          Number(a.confidence === "high") ||
          Math.abs((b.performanceScore ?? 50) - 50) -
          Math.abs((a.performanceScore ?? 50) - 50) ||
          a.playerId - b.playerId
      );

    for (const recommendation of recommendations) {
      if (remainingMoves === 0) break;

      const destination =
        recommendation.recommendedLevel;

      const action =
        recommendation.recommendation;

      if (
        destination === "MLB" ||
        (action !== "promote" && action !== "demote") ||
        !playingLevels.has(destination)
      ) {
        continue;
      }

      current = moveMinorLeaguePlayer(
        current,
        team.id,
        recommendation.playerId,
        destination
      );

      result.moves.push({
        playerId: recommendation.playerId,
        organizationId: team.id,
        previousLevel: recommendation.currentLevel,
        destination,
        action,
      });

      if (action === "promote") {
        result.promotions++;
      } else {
        result.demotions++;
      }

      remainingMoves--;
    }
  }

  result.universe = current;

  return result;
}
