import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import type { ArbitrationContractControl } from "./evaluateArbitrationTenderEligibility";
import { evaluateAIArbitrationDecision } from "./evaluateAIArbitrationDecision";
import { recordArbitrationTenderDecision } from "./recordArbitrationTenderDecision";

export function runAIArbitrationRound(
  universe: GMUniverse,
  humanTeamId: number,
  contractControls: ReadonlyMap<
    number,
    ArbitrationContractControl
  >,
  projections: ReadonlyMap<
    number,
    { projectedWar: number }
  >
) {
  if (
    !universe.teams.some(team =>
      team.id === humanTeamId
    )
  ) {
    throw new Error("Human organization not found.");
  }

  let current = universe;

  let tendered = 0;
  let nonTendered = 0;
  let requiresReview = 0;

  const candidates = universe.players
    .filter(player =>
      player.organizationId !== null &&
      isManagementActionAuthorized(
        universe,
        humanTeamId,
        player.organizationId,
        "contractManagement",
        "ai"
      ) &&
      player.onFortyMan &&
      contractControls.get(player.id) === "renewable"
    )
    .sort((a, b) => a.id - b.id);

  for (const player of candidates) {
    if (
      current.arbitrationRecords?.some(record =>
        record.playerId === player.id &&
        record.season === current.season
      )
    ) {
      continue;
    }

    const projection = projections.get(player.id);

    if (!projection) {
      requiresReview++;
      continue;
    }

    const teamId = player.organizationId!;

    const evaluation =
      evaluateAIArbitrationDecision(
        current,
        teamId,
        player.id,
        "renewable",
        projection.projectedWar
      );

    if (evaluation.decision === "requires-review") {
      requiresReview++;
      continue;
    }

    current = recordArbitrationTenderDecision(
      current,
      teamId,
      player.id,
      evaluation.decision,
      "renewable",
      projection.projectedWar
    );

    if (evaluation.decision === "tender") {
      tendered++;
    } else {
      nonTendered++;
    }
  }

  return {
    universe: current,
    summary: {
      candidates: candidates.length,
      tendered,
      nonTendered,
      requiresReview,
      decisionsRecorded: tendered + nonTendered,
    },
  };
}
