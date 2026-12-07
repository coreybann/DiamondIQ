import { getFranchise } from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

import {
  executeMinorLeagueSigning,
} from "./executeMinorLeagueSigning";

import type {
  GMMinorLeagueContractOffer,
} from "./minorLeagueContractTypes";

import type {
  GMMinorLeagueDecisionContext,
} from "./evaluateMinorLeagueContractDecision";

export async function saveFranchiseMinorLeagueSigning(
  franchiseId: string,
  offer: GMMinorLeagueContractOffer,
  context: GMMinorLeagueDecisionContext,
  expectedRevision: number
) {
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0
  ) {
    throw new Error("Invalid franchise revision.");
  }

  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe is unavailable.");
  }

  if (franchise.teamId !== offer.teamId) {
    throw new Error(
      "Cannot sign players for another organization."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe => executeMinorLeagueSigning(
      universe,
      offer,
      context
    ),
    expectedRevision
  );
}
