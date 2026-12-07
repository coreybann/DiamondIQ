import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

import {
  executeRuleFiveDraftSelection,
  passRuleFiveDraftSelection,
} from "./executeRuleFiveDraftSelection";

import {
  runAIRuleFiveDraft,
} from "./runAIRuleFiveDraft";

import {
  isRuleFiveProtectionPeriodOpen,
} from "./ruleFiveDraftCalendar";

import {
  evaluateRuleFiveEligibility,
} from "./evaluateRuleFiveEligibility";

import {
  executeRuleFiveReturn,
} from "./resolveRuleFiveRosterObligation";

import {
  getFranchise,
} from "./franchiseStorage";

export type GMRuleFiveHumanAction =
  | { type: "protect"; playerId: number }
  | { type: "select"; playerId: number }
  | { type: "pass" }
  | {
      type: "return";
      recordId: string;
      accept: boolean;
    };

export async function saveFranchiseRuleFiveAction(
  franchiseId: string,
  action: GMRuleFiveHumanAction,
  expectedRevision: number
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  const teamId = franchise.teamId;

  return updateFranchiseUniverse(
    franchiseId,
    universe => {
      if (action.type === "protect") {
        if (!isRuleFiveProtectionPeriodOpen(universe)) {
          throw new Error("Protection period is closed.");
        }

        const team = universe.teams.find(
          entry => entry.id === teamId
        )!;

        const player = universe.players.find(
          entry => entry.id === action.playerId
        );

        if (
          !player ||
          player.organizationId !== teamId ||
          !team.playerIds.includes(player.id) ||
          player.rosterStatus !== "minor-league" ||
          player.onFortyMan ||
          player.onActiveRoster
        ) {
          throw new Error("Player cannot be protected.");
        }

        const eligibility =
          evaluateRuleFiveEligibility(
            universe,
            teamId,
            player.id
          );

        if (!eligibility.eligible) {
          throw new Error(eligibility.reason);
        }

        const count = universe.players.filter(
          entry =>
            entry.organizationId === teamId &&
            entry.onFortyMan
        ).length;

        if (count >= 40) {
          throw new Error("40-man roster is full.");
        }

        player.onFortyMan = true;
        player.rosterStatus = "40-man";

        universe.transactions.push({
          id: crypto.randomUUID(),
          date: universe.currentDate,
          type: "roster-move",
          teamIds: [teamId],
          playerIds: [player.id],
          description:
            team.name +
            " protected " +
            player.name +
            " from the Rule 5 Draft.",
        });

        return universe;
      }

      if (action.type === "return") {
        return executeRuleFiveReturn(
          universe,
          action.recordId,
          teamId,
          action.accept
        );
      }

      const updated =
        action.type === "select"
          ? executeRuleFiveDraftSelection(
              universe,
              teamId,
              action.playerId
            )
          : passRuleFiveDraftSelection(
              universe,
              teamId
            );

      return runAIRuleFiveDraft(
        updated,
        teamId
      ).universe;
    },
    expectedRevision
  );
}
