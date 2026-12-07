import type { GMUniverse } from "./universeTypes";

import type {
  GMRuleFiveProfessionalService,
} from "./ruleFiveDraftTypes";

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function calculateRuleFiveProfessionalSeasons(
  signingDate: string,
  evaluationDate: string
): number {
  if (
    !validDate(signingDate) ||
    !validDate(evaluationDate) ||
    signingDate > evaluationDate
  ) {
    throw new Error("Invalid professional service dates.");
  }

  const signingYear = Number(signingDate.slice(0, 4));
  const evaluationYear = Number(evaluationDate.slice(0, 4));

  // Count completed annual professional seasons.
  // October 1 is the provisional season completion boundary.
  const firstSeason =
    signingDate.slice(5) >= "10-01"
      ? signingYear + 1
      : signingYear;

  const lastCompletedSeason =
    evaluationDate.slice(5) >= "10-01"
      ? evaluationYear
      : evaluationYear - 1;

  return Math.max(
    0,
    lastCompletedSeason - firstSeason + 1
  );
}

export function initializeRuleFiveProfessionalService(
  universe: GMUniverse
): GMUniverse {
  const updated = structuredClone(universe);

  updated.ruleFiveProfessionalService ??= [];

  const existing = new Set<number>();

  for (const record of updated.ruleFiveProfessionalService) {
    if (existing.has(record.playerId)) {
      throw new Error("Duplicate professional service record.");
    }

    existing.add(record.playerId);
  }

  for (const player of updated.players) {
    if (existing.has(player.id)) continue;

    updated.ruleFiveProfessionalService.push({
      playerId: player.id,
      firstProfessionalSigningDate: null,
      ageAtFirstProfessionalSigning: null,
      completedProfessionalSeasons: null,
      source: "unknown",
    });

    existing.add(player.id);
  }

  return updated;
}

export function registerRuleFiveProfessionalSigning(
  universe: GMUniverse,
  playerId: number,
  signingDate: string,
  signingAge: number,
  source: "sourced" | "simulated"
): GMUniverse {
  if (!universe.players.some(player => player.id === playerId)) {
    throw new Error("Player not found.");
  }

  if (
    !Number.isSafeInteger(signingAge) ||
    signingAge < 16 ||
    signingAge > 60
  ) {
    throw new Error("Invalid professional signing age.");
  }

  if (source !== "sourced" && source !== "simulated") {
    throw new Error("Invalid professional service source.");
  }

  const completedProfessionalSeasons =
    calculateRuleFiveProfessionalSeasons(
      signingDate,
      universe.currentDate
    );

  const updated =
    initializeRuleFiveProfessionalService(universe);

  const records = updated.ruleFiveProfessionalService!;

  const index = records.findIndex(
    record => record.playerId === playerId
  );

  const existing = records[index];

  if (
    existing.source !== "unknown" ||
    existing.firstProfessionalSigningDate !== null ||
    existing.ageAtFirstProfessionalSigning !== null ||
    existing.completedProfessionalSeasons !== null
  ) {
    throw new Error(
      "Professional signing information already recorded."
    );
  }

  const record: GMRuleFiveProfessionalService = {
    playerId,
    firstProfessionalSigningDate: signingDate,
    ageAtFirstProfessionalSigning: signingAge,
    completedProfessionalSeasons,
    source,
  };

  records[index] = record;

  return updated;
}

export function refreshRuleFiveProfessionalService(
  universe: GMUniverse
): GMUniverse {
  if (!validDate(universe.currentDate)) {
    throw new Error("Invalid professional service evaluation date.");
  }

  const updated =
    initializeRuleFiveProfessionalService(universe);

  for (const record of updated.ruleFiveProfessionalService!) {
    if (
      record.source === "unknown" ||
      record.firstProfessionalSigningDate === null ||
      record.ageAtFirstProfessionalSigning === null
    ) {
      continue;
    }

    // Preserve externally sourced service totals.
    // Historical interruptions and exceptions may apply.
    if (record.source === "sourced") continue;

    const calculated =
      calculateRuleFiveProfessionalSeasons(
        record.firstProfessionalSigningDate,
        updated.currentDate
      );

    record.completedProfessionalSeasons = Math.max(
      record.completedProfessionalSeasons ?? 0,
      calculated
    );
  }

  return updated;
}
