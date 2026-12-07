import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMRetirementRecord,
} from "./retirementTypes";

import {
  evaluatePlayerRetirement,
} from "./evaluatePlayerRetirement";

export function processAnnualRetirements(
  universe: GMUniverse,
  franchiseSeed: string
) {
  const summary = {
    evaluated: 0,
    retired: 0,
    continuing: 0,
    protected: 0,
    requiresReview: 0,
    alreadyProcessed: false,
  };

  if (!franchiseSeed.trim()) {
    throw new Error("Franchise retirement seed required.");
  }

  if (
    universe.lastPlayerAgingSeason !== universe.season
  ) {
    throw new Error(
      "Annual player aging must precede retirement processing."
    );
  }

  const archive = universe.seasonHistory?.archives.find(
    entry => entry.season === universe.season - 1
  );

  if (
    !archive ||
    universe.currentDate <= archive.postseasonCompletedDate
  ) {
    throw new Error("Completed season archive required.");
  }

  const history = universe.retirementHistory;

  if (
    history &&
    (
      history.modelVersion !== 1 ||
      !Number.isSafeInteger(history.lastProcessedSeason) ||
      history.lastProcessedSeason > universe.season
    )
  ) {
    throw new Error("Invalid retirement history.");
  }

  const existingRecords = history?.records ?? [];

  const retiredIds = new Set(
    existingRecords.map(record => record.playerId)
  );

  if (retiredIds.size !== existingRecords.length) {
    throw new Error("Duplicate retirement records.");
  }

  const currentIds = new Set(
    universe.players.map(player => player.id)
  );

  if (currentIds.size !== universe.players.length) {
    throw new Error("Duplicate current player identities.");
  }

  for (const id of retiredIds) {
    if (currentIds.has(id)) {
      throw new Error("Retired player returned to active universe.");
    }
  }

  if (history?.lastProcessedSeason === universe.season) {
    return {
      universe,
      summary: {
        ...summary,
        alreadyProcessed: true,
      },
      retirements: [] as GMRetirementRecord[],
    };
  }

  if (
    history &&
    history.lastProcessedSeason !== universe.season - 1
  ) {
    throw new Error("Retirement processing cannot skip seasons.");
  }

  const retirements: GMRetirementRecord[] = [];

  const organizationPlayerIds = new Set(
    universe.teams.flatMap(team => team.playerIds)
  );

  for (const player of universe.players) {
    const decision = evaluatePlayerRetirement(
      player,
      universe.season,
      franchiseSeed
    );

    if (decision.decision === "review") {
      summary.requiresReview++;
      continue;
    }

    if (
      decision.decision === "protected" ||
      player.organizationId !== null ||
      player.rosterStatus !== "free-agent" ||
      player.onFortyMan ||
      player.onActiveRoster ||
      organizationPlayerIds.has(player.id) ||
      universe.dfaRecords?.some(
        record =>
          record.playerId === player.id &&
          record.resolvedDate === null
      )
    ) {
      summary.protected++;
      continue;
    }

    if (!decision.eligible) {
      continue;
    }

    summary.evaluated++;

    if (decision.decision !== "retire") {
      summary.continuing++;
      continue;
    }

    // Conservatively protect players referenced by
    // financial or negotiation records until those
    // records can be resolved by their own systems.
    const obligationFields = [
      universe.contractOffers,
      universe.tradeNegotiations,
      universe.retainedSalaryObligations,
      universe.releaseWaiverRecords,
      universe.releaseWaiverClaims,
      universe.waiverClaims,
      universe.arbitrationRecords,
    ];

    function referencesPlayer(value: unknown): boolean {
      if (Array.isArray(value)) {
        return value.some(referencesPlayer);
      }

      if (value && typeof value === "object") {
        return Object.entries(value).some(
          ([key, entry]) => {
            if (key === "playerId") {
              return entry === player.id;
            }

            if (
              key === "playerIds" &&
              Array.isArray(entry)
            ) {
              return entry.includes(player.id);
            }

            return referencesPlayer(entry);
          }
        );
      }

      return false;
    }

    if (obligationFields.some(referencesPlayer)) {
      summary.protected++;
      continue;
    }

    retirements.push({
      playerId: player.id,
      season: universe.season,
      retirementDate: universe.currentDate,
      finalAge: player.age!,
      probability: decision.probability,
      playerSnapshot: structuredClone(player),
    });

    summary.retired++;
  }

  const newRetiredIds = new Set(
    retirements.map(record => record.playerId)
  );

  const updated: GMUniverse = {
    ...universe,
    players: universe.players.filter(
      player => !newRetiredIds.has(player.id)
    ),
    retirementHistory: {
      modelVersion: 1,
      lastProcessedSeason: universe.season,
      records: [
        ...existingRecords,
        ...retirements,
      ],
    },
  };

  return {
    universe: updated,
    summary,
    retirements,
  };
}
