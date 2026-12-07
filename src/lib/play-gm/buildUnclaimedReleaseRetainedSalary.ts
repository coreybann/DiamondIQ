import type { GMUniverse } from "./universeTypes";
import type { GMRetainedSalaryObligation } from "./retainedSalaryTypes";
import { evaluateUnclaimedReleaseEligibility } from "./evaluateUnclaimedReleaseEligibility";

export function buildUnclaimedReleaseRetainedSalary(
  universe: GMUniverse,
  releaseRecordId: string,
  remainingGuaranteedSalaryMillions: number | null = null
): GMRetainedSalaryObligation {
  const eligibility =
    evaluateUnclaimedReleaseEligibility(
      universe,
      releaseRecordId
    );

  if (
    !eligibility.eligible ||
    eligibility.playerId === null ||
    eligibility.originatingTeamId === null
  ) {
    throw new Error(
      eligibility.reason ??
        "Player is not eligible for unconditional release."
    );
  }

  const player = universe.players.find(
    entry => entry.id === eligibility.playerId
  )!;

  if (
    (universe.retainedSalaryObligations ?? []).some(
      entry =>
        entry.source === "release" &&
        entry.sourceRecordId === releaseRecordId
    )
  ) {
    throw new Error(
      "Release retained salary obligation already exists."
    );
  }

  if (
    player.salaryMillions !== null &&
    (
      !Number.isFinite(player.salaryMillions) ||
      player.salaryMillions < 0
    )
  ) {
    throw new Error("Invalid annual player salary.");
  }

  if (
    remainingGuaranteedSalaryMillions !== null &&
    (
      !Number.isFinite(remainingGuaranteedSalaryMillions) ||
      remainingGuaranteedSalaryMillions < 0
    )
  ) {
    throw new Error(
      "Invalid remaining guaranteed salary obligation."
    );
  }

  const annualSalaryKnown =
    player.salaryMillions !== null &&
    (
      player.salaryType === "listed" ||
      player.salaryType === "simulated"
    );

  return {
    id: crypto.randomUUID(),
    teamId: eligibility.originatingTeamId,
    playerId: eligibility.playerId,
    sourceRecordId: releaseRecordId,
    source: "release",
    season: universe.season,
    createdDate: universe.currentDate,

    annualSalaryMillions:
      annualSalaryKnown ? player.salaryMillions : null,

    retainedSalaryMillions: null,
    payrollIncludedSalaryMillions: null,

    remainingGuaranteedSalaryMillions,
    totalRetainedSalaryMillions:
      remainingGuaranteedSalaryMillions,
    totalForfeitedSalaryMillions: null,

    status: "requires-review",
  };
}
