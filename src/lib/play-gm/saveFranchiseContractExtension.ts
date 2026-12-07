import {
  getFranchise,
} from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

import {
  executeContractExtension,
  resolveContractExtensionCounteroffer,
} from "./executeContractExtension";

import type {
  GMContractExtensionProposal,
} from "./validateContractExtensionOffer";

export async function saveFranchiseContractExtension(
  franchiseId: string,
  proposal: GMContractExtensionProposal,
  projectedWar: number | null,
  expectedRevision: number,
  minimumSalaryMillions: number = 0.8
) {
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0
  ) {
    throw new Error("Invalid franchise revision.");
  }

  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (proposal.teamId !== franchise.teamId) {
    throw new Error(
      "You cannot negotiate extensions for another organization."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      executeContractExtension(
        universe,
        proposal,
        projectedWar,
        minimumSalaryMillions
      ),
    expectedRevision
  );
}

export async function saveFranchiseExtensionCounteroffer(
  franchiseId: string,
  offerId: string,
  action: "accept" | "withdraw",
  expectedRevision: number,
  minimumSalaryMillions: number = 0.8
) {
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0
  ) {
    throw new Error("Invalid franchise revision.");
  }

  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      resolveContractExtensionCounteroffer(
        universe,
        franchise.teamId,
        offerId,
        action,
        minimumSalaryMillions
      ),
    expectedRevision
  );
}
