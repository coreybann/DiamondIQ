import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import {
  getCurrentRuleFiveDraftPick,
} from "./initializeRuleFiveDraft";

import {
  validateRuleFiveDraftSelection,
} from "./validateRuleFiveDraftSelection";

import {
  executeRuleFiveDraftSelection,
  passRuleFiveDraftSelection,
} from "./executeRuleFiveDraftSelection";

import {
  isRuleFiveDraftDay,
} from "./ruleFiveDraftCalendar";

import {
  scoreAIRuleFiveProtection,
} from "./runAIRuleFiveProtection";

export type GMAIRuleFiveSelection = {
  teamId: number;
  playerId: number;
  score: number;
};

export function scoreAIRuleFiveSelection(
  universe: GMUniverse,
  teamId: number,
  player: GMPlayer
): number {
  const talent = scoreAIRuleFiveProtection(player);

  if (talent <= 0) return 0;

  const positionalDepth = universe.players.filter(
    entry =>
      entry.organizationId === teamId &&
      entry.onFortyMan &&
      entry.position === player.position
  ).length;

  const depthAdjustment =
    Math.max(-12, Math.min(8, (3 - positionalDepth) * 3));

  const readinessAdjustment =
    player.age !== null &&
    player.age >= 22 &&
    player.age <= 27
      ? 5
      : 0;

  return Number(
    (
      talent +
      depthAdjustment +
      readinessAdjustment
    ).toFixed(2)
  );
}

export function runAIRuleFiveDraft(
  universe: GMUniverse,
  humanTeamId: number,
  minimumScore: number = 60,
  minimumSalaryMillions: number = 0.8
): {
  universe: GMUniverse;
  selections: GMAIRuleFiveSelection[];
  passes: number;
  awaitingHuman: boolean;
  completed: boolean;
} {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human organization not found.");
  }

  if (
    !Number.isFinite(minimumScore) ||
    minimumScore < 0 ||
    minimumScore > 100 ||
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0
  ) {
    throw new Error("Invalid AI Rule 5 configuration.");
  }

  const selections: GMAIRuleFiveSelection[] = [];

  let current = universe;
  let passes = 0;
  let awaitingHuman = false;

  if (
    !isRuleFiveDraftDay(current) ||
    current.ruleFiveDraft?.status !== "in-progress"
  ) {
    return {
      universe: current,
      selections,
      passes,
      awaitingHuman,
      completed:
        current.ruleFiveDraft?.status === "completed",
    };
  }

  while (
    current.ruleFiveDraft?.status === "in-progress"
  ) {
    const pick =
      getCurrentRuleFiveDraftPick(current)!;

    if (pick.teamId === humanTeamId) {
      awaitingHuman = true;
      break;
    }

    const team = current.teams.find(
      entry => entry.id === pick.teamId
    )!;

    const budget =
      team.ownershipBudget?.targetPayrollMillions ??
      team.payrollBudgetMillions;

    const affordable =
      team.payrollKnown &&
      Number.isFinite(team.payrollMillions) &&
      team.payrollMillions >= 0 &&
      typeof budget === "number" &&
      Number.isFinite(budget) &&
      team.payrollMillions + minimumSalaryMillions <= budget;

    const candidates = affordable
      ? current.ruleFiveDraft.eligibilityRecords
          .filter(record =>
            record.eligible &&
            !record.protected &&
            record.organizationId !== team.id
          )
          .flatMap(record => {
            const player = current.players.find(
              entry => entry.id === record.playerId
            );

            if (!player) return [];

            if (
              player.contractTerms ||
              (
                player.contractOption &&
                ["pending", "exercised"].includes(
                  player.contractOption.status
                )
              ) ||
              (
                player.salaryMillions !== null &&
                player.salaryMillions !== 0
              ) ||
              (current.contractExtensionOffers ?? []).some(
                offer =>
                  offer.playerId === player.id &&
                  offer.status === "accepted" &&
                  offer.startSeason + offer.years >
                    current.season
              )
            ) {
              return [];
            }

            const validation =
              validateRuleFiveDraftSelection(
                current,
                team.id,
                player.id
              );

            if (!validation.valid) return [];

            const score =
              scoreAIRuleFiveSelection(
                current,
                team.id,
                player
              );

            return score > 0 && score >= minimumScore
              ? [{ playerId: player.id, score }]
              : [];
          })
          .sort((a, b) =>
            b.score - a.score ||
            a.playerId - b.playerId
          )
      : [];

    const best = candidates[0];

    if (!best) {
      current = passRuleFiveDraftSelection(
        current,
        team.id
      );

      passes++;
      continue;
    }

    current = executeRuleFiveDraftSelection(
      current,
      team.id,
      best.playerId,
      minimumSalaryMillions
    );

    selections.push({
      teamId: team.id,
      playerId: best.playerId,
      score: best.score,
    });
  }

  return {
    universe: current,
    selections,
    passes,
    awaitingHuman,
    completed:
      current.ruleFiveDraft?.status === "completed",
  };
}
