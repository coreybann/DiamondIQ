import type {
  GMUniverse,
} from "./universeTypes";

import {
  evaluateContractExpiration,
} from "./evaluateContractExpiration";

import {
  executeContractDeparture,
} from "./executeContractDeparture";

export type GMOffseasonContractReview = {
  playerId: number;
  teamId: number;
  reason: string;
};

export function processOffseasonContractExpirations(
  universe: GMUniverse,
  confirmedPayrollPlayers: ReadonlySet<number> = new Set()
) {
  const previousSeason = universe.season - 1;

  const archive = universe.seasonHistory?.archives.find(
    item => item.season === previousSeason
  );

  if (!archive) {
    throw new Error(
      "Previous season archive required for offseason expiration."
    );
  }

  if (
    universe.currentDate <= archive.postseasonCompletedDate ||
    !universe.currentDate.startsWith(`${previousSeason}-`)
  ) {
    throw new Error(
      "Offseason expiration requires the preceding calendar-year offseason."
    );
  }

  let current = universe;

  const summary = {
    evaluated: 0,
    expirations: 0,
    activeContracts: 0,
    protectedOptions: 0,
    requiresReview: 0,
    unavailableTerms: 0,
  };

  const reviews: GMOffseasonContractReview[] = [];

  const expiredPlayerIds: number[] = [];

  function review(
    playerId: number,
    teamId: number,
    reason: string
  ) {
    summary.requiresReview++;

    reviews.push({
      playerId,
      teamId,
      reason,
    });
  }

  for (const original of universe.players) {
    const player = current.players.find(
      entry => entry.id === original.id
    );

    if (
      !player ||
      player.organizationId === null ||
      player.rosterStatus === "free-agent"
    ) {
      continue;
    }

    const teamId = player.organizationId;

    if (!player.contractTerms) {
      summary.unavailableTerms++;
      continue;
    }

    summary.evaluated++;

    if (
      player.contractTerms.endSeason >= current.season
    ) {
      summary.activeContracts++;
      continue;
    }

    const option = player.contractOption;

    if (
      option &&
      option.optionYear >= current.season &&
      (
        option.status === "pending" ||
        option.status === "exercised"
      )
    ) {
      summary.protectedOptions++;
      continue;
    }

    const eligibility = evaluateContractExpiration(
      current,
      teamId,
      player.id
    );

    if (!eligibility.eligible) {
      review(
        player.id,
        teamId,
        eligibility.reason
      );

      continue;
    }

    try {
      const departed = executeContractDeparture(
        current,
        teamId,
        player.id,
        "contract-expiration",
        confirmedPayrollPlayers.has(player.id)
      );

      const released = departed.players.find(
        entry => entry.id === player.id
      );

      if (
        !released ||
        released.organizationId !== null ||
        released.rosterStatus !== "free-agent"
      ) {
        throw new Error(
          "Contract departure did not establish free agency."
        );
      }

      current = departed;

      summary.expirations++;
      expiredPlayerIds.push(player.id);
    } catch (error) {
      review(
        player.id,
        teamId,
        error instanceof Error
          ? error.message
          : "Contract expiration requires review."
      );
    }
  }

  return {
    universe: current,
    summary,
    reviews,
    expiredPlayerIds,
  };
}
