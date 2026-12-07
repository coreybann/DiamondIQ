import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import { resolveContractOption } from "./resolveContractOption";
import { loadContractPayrollConfirmations } from "./loadContractPayrollConfirmations";

export function runAIContractOptionRound(
  universe: GMUniverse,
  humanTeamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
) {
  let current = universe;

  const summary = {
    exercised: 0,
    declined: 0,
    requiresReview: 0,
  };

  const confirmations =
    loadContractPayrollConfirmations(universe);

  for (const player of universe.players) {
    const option = player.contractOption;
    const teamId = player.organizationId;

    if (
      teamId === null ||
      !isManagementActionAuthorized(
        universe,
        humanTeamId,
        teamId,
        "contractManagement",
        "ai"
      ) ||
      !option ||
      option.status !== "pending" ||
      option.optionYear !== universe.season
    ) {
      continue;
    }

    const projection = projections.get(player.id);
    const salary = option.optionSalaryMillions;

    if (
      !confirmations.has(player.id) ||
      !projection ||
      !Number.isFinite(projection.projectedWar) ||
      salary === null ||
      !Number.isFinite(salary) ||
      salary <= 0 ||
      option.optionType === "opt-out" ||
      option.buyoutMillions !== 0
    ) {
      summary.requiresReview++;
      continue;
    }

    const marketValue =
      Math.max(0.8, projection.projectedWar * 8);

    const clubWantsExercise = marketValue >= salary;
    const playerWantsExercise = salary >= marketValue;

    const exercise =
      option.optionType === "club"
        ? clubWantsExercise
        : option.optionType === "player"
          ? playerWantsExercise
          : clubWantsExercise && playerWantsExercise;

    try {
      current = resolveContractOption(
        current,
        teamId,
        player.id,
        exercise ? "exercise" : "decline",
        true
      );

      if (exercise) {
        summary.exercised++;
      } else {
        summary.declined++;
      }
    } catch {
      summary.requiresReview++;
    }
  }

  return {
    universe: current,
    summary,
  };
}
