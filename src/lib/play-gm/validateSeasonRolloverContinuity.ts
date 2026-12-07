import type {
  GMUniverse,
} from "./universeTypes";

export const ROLLOVER_PROTECTED_FIELDS = [
  "teams",
  "players",
  "transactions",
  "dfaRecords",
  "waiverClaims",
  "releaseWaiverRecords",
  "releaseWaiverClaims",
  "releaseWaiverAcquisitionAccounting",
  "retainedSalaryObligations",
  "tradeNegotiations",
  "contractOffers",
  "freeAgentCandidates",
  "arbitrationRecords",
  "playerHealth",
  "playerDevelopment",
  "teamStandings",
] as const satisfies readonly (keyof GMUniverse)[];

export function validateSeasonRolloverContinuity(
  previous: GMUniverse,
  next: GMUniverse
): void {
  if (next.season !== previous.season + 1) {
    throw new Error("Invalid rollover season progression.");
  }

  if (next.currentDate < previous.currentDate) {
    throw new Error("Rollover cannot move calendar backward.");
  }

  if (
    next.schemaVersion !== previous.schemaVersion ||
    next.initializedAt !== previous.initializedAt ||
    next.startingDate !== previous.startingDate
  ) {
    throw new Error("Franchise identity changed during rollover.");
  }

  for (const field of ROLLOVER_PROTECTED_FIELDS) {
    if (
      JSON.stringify(previous[field]) !==
      JSON.stringify(next[field])
    ) {
      throw new Error(
        `Protected rollover records changed: ${field}`
      );
    }
  }

  const previousArchives =
    previous.seasonHistory?.archives ?? [];

  const nextArchives =
    next.seasonHistory?.archives ?? [];

  const seasons = new Set(
    nextArchives.map(archive => archive.season)
  );

  if (seasons.size !== nextArchives.length) {
    throw new Error("Duplicate historical season archives.");
  }

  for (const archive of previousArchives) {
    const preserved = nextArchives.find(
      item => item.season === archive.season
    );

    if (
      !preserved ||
      JSON.stringify(preserved) !==
        JSON.stringify(archive)
    ) {
      throw new Error(
        `Historical season changed during rollover: ${archive.season}`
      );
    }
  }

  const completedArchive = nextArchives.find(
    archive => archive.season === previous.season
  );

  if (!completedArchive) {
    throw new Error("Completed season archive missing.");
  }

  const alreadyArchived = previousArchives.some(
    archive => archive.season === previous.season
  );

  if (
    nextArchives.length !==
      previousArchives.length + (alreadyArchived ? 0 : 1)
  ) {
    throw new Error("Unexpected historical archive changes.");
  }

  if (
    next.gameSimulation !== undefined ||
    next.postseason !== undefined ||
    next.springTraining !== undefined ||
    next.amateurDraft !== undefined
  ) {
    throw new Error("Previous seasonal state was not cleared.");
  }
}
