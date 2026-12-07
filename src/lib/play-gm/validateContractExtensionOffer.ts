import type { GMUniverse } from "./universeTypes";

import {
  evaluateContractExtensionEligibility,
} from "./evaluateContractExtensionEligibility";

export type GMContractExtensionProposal = {
  playerId: number;
  teamId: number;
  startSeason: number;
  years: number;
  annualSalaryMillions: number;
};

export function getEarliestExtensionStartSeason(
  universe: GMUniverse,
  playerId: number
): number {
  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  let startSeason = universe.season + 1;

  if (player.contractTerms) {
    const endSeason = player.contractTerms.endSeason;

    if (!Number.isSafeInteger(endSeason)) {
      throw new Error("Existing contract requires review.");
    }

    startSeason = Math.max(
      startSeason,
      endSeason + 1
    );
  }

  const option = player.contractOption;

  if (
    option &&
    (
      option.status === "pending" ||
      option.status === "exercised"
    )
  ) {
    if (!Number.isSafeInteger(option.optionYear)) {
      throw new Error("Contract option requires review.");
    }

    startSeason = Math.max(
      startSeason,
      option.optionYear + 1
    );
  }

  for (const offer of universe.contractExtensionOffers ?? []) {
    if (
      offer.playerId === playerId &&
      offer.status === "accepted"
    ) {
      startSeason = Math.max(
        startSeason,
        offer.startSeason + offer.years
      );
    }
  }

  return startSeason;
}

export function validateContractExtensionOffer(
  universe: GMUniverse,
  proposal: GMContractExtensionProposal,
  minimumSalaryMillions: number = 0.8
): void {
  if (
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0
  ) {
    throw new Error("Invalid minimum salary.");
  }

  if (
    !Number.isSafeInteger(proposal.playerId) ||
    proposal.playerId <= 0 ||
    !Number.isSafeInteger(proposal.teamId) ||
    proposal.teamId <= 0
  ) {
    throw new Error("Invalid player or organization.");
  }

  const eligibility =
    evaluateContractExtensionEligibility(
      universe,
      proposal.teamId,
      proposal.playerId
    );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ?? "Player is not extension eligible."
    );
  }

  if (
    !Number.isSafeInteger(proposal.years) ||
    proposal.years < 1 ||
    proposal.years > 15
  ) {
    throw new Error(
      "Extension length must be between 1 and 15 years."
    );
  }

  if (
    !Number.isFinite(proposal.annualSalaryMillions) ||
    proposal.annualSalaryMillions < minimumSalaryMillions
  ) {
    throw new Error(
      "Extension salary must meet the MLB minimum."
    );
  }

  if (
    !Number.isFinite(
      proposal.annualSalaryMillions * proposal.years
    )
  ) {
    throw new Error("Invalid total contract value.");
  }

  const earliestStart =
    getEarliestExtensionStartSeason(
      universe,
      proposal.playerId
    );

  if (
    !Number.isSafeInteger(proposal.startSeason) ||
    proposal.startSeason !== earliestStart
  ) {
    throw new Error(
      "Extension must begin in season " +
      earliestStart +
      " without overlapping existing commitments."
    );
  }

  if (
    !Number.isSafeInteger(
      proposal.startSeason + proposal.years - 1
    )
  ) {
    throw new Error("Invalid extension end season.");
  }
}
