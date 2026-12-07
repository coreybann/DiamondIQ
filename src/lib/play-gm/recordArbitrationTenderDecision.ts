import type { GMUniverse } from "./universeTypes";
import type { GMArbitrationRecord } from "./arbitrationTypes";
import {
  evaluateArbitrationTenderEligibility,
  type ArbitrationContractControl,
} from "./evaluateArbitrationTenderEligibility";
import { projectArbitrationSalary } from "./projectArbitrationSalary";

export function recordArbitrationTenderDecision(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  decision: "tender" | "non-tender",
  contractControl: ArbitrationContractControl,
  projectedWar: number
): GMUniverse {
  if (
    decision !== "tender" &&
    decision !== "non-tender"
  ) {
    throw new Error("Invalid tender decision.");
  }

  const eligibility =
    evaluateArbitrationTenderEligibility(
      universe,
      teamId,
      playerId,
      contractControl
    );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const existing = universe.arbitrationRecords ?? [];

  if (
    existing.some(record =>
      record.playerId === playerId &&
      record.season === universe.season
    )
  ) {
    throw new Error(
      "An arbitration decision already exists for this season."
    );
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const projection = projectArbitrationSalary(
    player,
    projectedWar
  );

  if (decision === "tender" && !projection) {
    throw new Error(
      "Arbitration salary projection requires review."
    );
  }

  const record: GMArbitrationRecord = {
    id: crypto.randomUUID(),
    playerId,
    teamId,
    season: universe.season,
    decisionDate: universe.currentDate,
    status:
      decision === "tender"
        ? "tendered"
        : "non-tender-pending",
    previousSalaryMillions: player.salaryMillions,
    projectedSalaryMillions:
      projection?.projectedSalaryMillions ?? null,
    teamOfferMillions:
      projection?.teamOfferMillions ?? null,
    playerRequestMillions:
      projection?.playerRequestMillions ?? null,
    agreedSalaryMillions: null,
    resolutionDate: null,
  };

  return {
    ...universe,
    arbitrationRecords: [...existing, record],
  };
}
