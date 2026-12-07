import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalBonusPool,
} from "./internationalFreeAgencyTypes";

export type GMInternationalPoolAllocation = {
  teamId: number;
  poolMillions: number;
};

function roundMoney(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function validateInternationalBonusPool(
  pool: GMInternationalBonusPool
): void {
  if (
    !Number.isSafeInteger(pool.teamId) ||
    pool.teamId <= 0
  ) {
    throw new Error("Invalid bonus pool organization.");
  }

  const amounts = [
    pool.initialPoolMillions,
    pool.acquiredPoolMillions,
    pool.transferredPoolMillions,
    pool.committedBonusMillions,
    pool.spentBonusMillions,
  ];

  if (
    amounts.some(
      amount => !Number.isFinite(amount) || amount < 0
    )
  ) {
    throw new Error("Invalid international bonus pool amount.");
  }

  if (
    pool.source !== "official" &&
    pool.source !== "simulated"
  ) {
    throw new Error("Invalid bonus pool source.");
  }

  const available = roundMoney(
    pool.initialPoolMillions +
    pool.acquiredPoolMillions -
    pool.transferredPoolMillions -
    pool.committedBonusMillions -
    pool.spentBonusMillions
  );

  if (available < 0) {
    throw new Error("International bonus pool is overallocated.");
  }
}

export function getInternationalBonusPoolRemaining(
  pool: GMInternationalBonusPool
): number {
  validateInternationalBonusPool(pool);

  return roundMoney(
    pool.initialPoolMillions +
    pool.acquiredPoolMillions -
    pool.transferredPoolMillions -
    pool.committedBonusMillions -
    pool.spentBonusMillions
  );
}

export function getOrganizationInternationalBonusPool(
  universe: GMUniverse,
  teamId: number
): GMInternationalBonusPool {
  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown organization.");
  }

  const matches =
    universe.internationalFreeAgency?.bonusPools.filter(
      pool => pool.teamId === teamId
    ) ?? [];

  if (matches.length !== 1) {
    throw new Error(
      "International bonus pool is missing or duplicated."
    );
  }

  validateInternationalBonusPool(matches[0]);

  return matches[0];
}

export function initializeInternationalBonusPools(
  universe: GMUniverse,
  allocations?: readonly GMInternationalPoolAllocation[]
): GMUniverse {
  const state = universe.internationalFreeAgency;

  if (!state || state.status === "completed") {
    throw new Error(
      "An active or scheduled signing period is required."
    );
  }

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    universe.teams.length !== 30 ||
    teamIds.size !== 30
  ) {
    throw new Error(
      "International bonus pools require 30 unique organizations."
    );
  }

  if (state.bonusPools.length > 0) {
    if (state.bonusPools.length !== 30) {
      throw new Error("Incomplete existing bonus pools.");
    }

    for (const team of universe.teams) {
      getOrganizationInternationalBonusPool(
        universe,
        team.id
      );
    }

    return universe;
  }

  if (
    state.offers.length > 0 ||
    state.signings.length > 0
  ) {
    throw new Error(
      "Cannot initialize bonus pools after signing activity."
    );
  }

  if (allocations) {
    if (
      allocations.length !== 30 ||
      new Set(
        allocations.map(entry => entry.teamId)
      ).size !== 30 ||
      allocations.some(
        entry =>
          !teamIds.has(entry.teamId) ||
          !Number.isFinite(entry.poolMillions) ||
          entry.poolMillions <= 0
      )
    ) {
      throw new Error(
        "Invalid international bonus pool allocations."
      );
    }
  }

  const updated = structuredClone(universe);

  updated.internationalFreeAgency!.bonusPools =
    [...updated.teams]
      .sort((a, b) => a.id - b.id)
      .map(team => {
        const allocation = allocations?.find(
          entry => entry.teamId === team.id
        );

        const pool: GMInternationalBonusPool = {
          teamId: team.id,
          initialPoolMillions:
            allocation?.poolMillions ?? 6,
          acquiredPoolMillions: 0,
          transferredPoolMillions: 0,
          committedBonusMillions: 0,
          spentBonusMillions: 0,
          source: allocations ? "official" : "simulated",
        };

        validateInternationalBonusPool(pool);

        return pool;
      });

  return updated;
}

export function getInternationalBonusPoolCharge(
  bonusMillions: number
): number {
  if (
    !Number.isFinite(bonusMillions) ||
    bonusMillions < 0
  ) {
    throw new Error("Invalid international signing bonus.");
  }

  return bonusMillions <= 0.01
    ? 0
    : roundMoney(bonusMillions);
}

export function canAffordInternationalSigningBonus(
  universe: GMUniverse,
  teamId: number,
  bonusMillions: number
): boolean {
  const pool =
    getOrganizationInternationalBonusPool(
      universe,
      teamId
    );

  return (
    getInternationalBonusPoolCharge(bonusMillions) <=
    getInternationalBonusPoolRemaining(pool)
  );
}
