import type { GMUniverse } from "./universeTypes";
import {
  evaluateDeferredOutrightElectionWindow,
  type GMDeferredElectionCalendar,
} from "./evaluateDeferredOutrightElectionWindow";

export function resolveDeferredElectionStatus(
  universe: GMUniverse,
  playerId: number,
  calendar: GMDeferredElectionCalendar
) {
  const evaluation =
    evaluateDeferredOutrightElectionWindow(
      universe,
      playerId,
      calendar
    );

  const base = {
    universe,
    playerId,
    evaluation,
    updated: false,
    requiresReview: false,
  };

  if (
    evaluation.status === "ownership-changed" ||
    evaluation.status === "roster-changed"
  ) {
    return {
      ...base,
      requiresReview: true,
      status: "requires-review" as const,
    };
  }

  if (
    evaluation.status !== "pending" ||
    evaluation.windowStatus !== "expired"
  ) {
    return {
      ...base,
      status: "unchanged" as const,
    };
  }

  const updated: GMUniverse = {
    ...universe,
    players: universe.players.map(player =>
      player.id === playerId
        ? {
            ...player,
            assignmentRights: {
              ...player.assignmentRights!,
              deferredOutrightElection: {
                ...player.assignmentRights!
                  .deferredOutrightElection!,
                status: "expired",
              },
            },
          }
        : player
    ),
  };

  return {
    ...base,
    universe: updated,
    updated: true,
    status: "expired" as const,
  };
}
