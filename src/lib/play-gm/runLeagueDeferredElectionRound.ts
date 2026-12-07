import type {
  GMDeferredElectionConfirmation,
} from "./validateDeferredElectionConfirmation";
import {
  resolveAIDeferredElectionDecision,
} from "./resolveAIDeferredElectionDecision";
import type {
  AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";
import type { GMUniverse } from "./universeTypes";
import {
  resolveDeferredElectionStatus,
} from "./resolveDeferredElectionStatus";
import type {
  GMDeferredElectionCalendar,
} from "./evaluateDeferredOutrightElectionWindow";

export type DeferredElectionCalendarProvider = (
  universe: GMUniverse,
  playerId: number
) => GMDeferredElectionCalendar | null;

export type DeferredElectionContextProvider = (
  universe: GMUniverse,
  playerId: number,
  teamId: number
) => AIOutrightDecisionContext | null;

export type DeferredElectionConfirmationIndex =
  ReadonlyMap<number, GMDeferredElectionConfirmation>;

type DeferredElectionRoundStatus =
  | "waiting"
  | "eligible"
  | "elected-free-agency"
  | "remained"
  | "expired"
  | "requires-review"
  | "execution-error";

type DeferredElectionRoundResult = {
  playerId: number;
  teamId: number;
  status: DeferredElectionRoundStatus;
  updated: boolean;
  reason: string | null;
};

export function runLeagueDeferredElectionRound(
  universe: GMUniverse,
  calendarProvider: DeferredElectionCalendarProvider,
  contextProvider?: DeferredElectionContextProvider,
  confirmations: DeferredElectionConfirmationIndex = new Map()
) {
  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (playerIds.has(player.id)) {
      throw new Error("Duplicate league player ID.");
    }

    playerIds.add(player.id);
  }

  const pending = universe.players
    .filter(player =>
      player.assignmentRights
        ?.deferredOutrightElection?.status === "pending"
    )
    .sort((a, b) => {
      const first =
        a.assignmentRights!.deferredOutrightElection!;

      const second =
        b.assignmentRights!.deferredOutrightElection!;

      return (
        first.assignmentDate.localeCompare(
          second.assignmentDate
        ) ||
        first.teamId - second.teamId ||
        a.id - b.id
      );
    });

  let current = universe;

  const results: DeferredElectionRoundResult[] = [];

  for (const player of pending) {
    const election =
      player.assignmentRights!.deferredOutrightElection!;

    const base = {
      playerId: player.id,
      teamId: election.teamId,
    };

    try {
      const calendar = calendarProvider(
        current,
        player.id
      );

      if (calendar === null) {
        results.push({
          ...base,
          status: "requires-review",
          updated: false,
          reason: "Applicable election calendar unavailable.",
        });

        continue;
      }

      const resolution = resolveDeferredElectionStatus(
        current,
        player.id,
        calendar
      );

      if (resolution.updated) {
        current = resolution.universe;
      }

      if (
        resolution.evaluation.canElect &&
        contextProvider
      ) {
        const context = contextProvider(
          current,
          player.id,
          election.teamId
        );

        if (context === null) {
          results.push({
            ...base,
            status: "requires-review",
            updated: false,
            reason: "Player decision context unavailable.",
          });

          continue;
        }

        const decision = resolveAIDeferredElectionDecision(
          current,
          player.id,
          calendar,
          context,
          confirmations.get(player.id)
        );

        if (decision.executed) {
          current = decision.universe;
        }

        results.push({
          ...base,
          status:
            decision.status === "unavailable"
              ? "requires-review"
              : decision.status,
          updated: decision.executed,
          reason: decision.decision.reason,
        });

        continue;
      }

      results.push({
        ...base,
        status: resolution.requiresReview
          ? "requires-review"
          : resolution.status === "expired"
            ? "expired"
            : resolution.evaluation.canElect
              ? "eligible"
              : "waiting",
        updated: resolution.updated,
        reason: resolution.requiresReview
          ? resolution.evaluation.status
          : null,
      });
    } catch (error) {
      results.push({
        ...base,
        status: "execution-error",
        updated: false,
        reason: error instanceof Error
          ? error.message
          : String(error),
      });
    }
  }

  return {
    universe: current,
    results,
    summary: {
      evaluated: results.length,
      waiting: results.filter(
        result => result.status === "waiting"
      ).length,
      eligible: results.filter(
        result => result.status === "eligible"
      ).length,
      electedFreeAgency: results.filter(
        result => result.status === "elected-free-agency"
      ).length,
      remained: results.filter(
        result => result.status === "remained"
      ).length,
      expired: results.filter(
        result => result.status === "expired"
      ).length,
      requiresReview: results.filter(
        result => result.status === "requires-review"
      ).length,
      executionErrors: results.filter(
        result => result.status === "execution-error"
      ).length,
      updated: results.filter(
        result => result.updated
      ).length,
    },
  };
}
