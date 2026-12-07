import type { GMUniverse } from "./universeTypes";

import type {
  GMContractExtensionOffer,
} from "./contractExtensionTypes";

import {
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "./validateContractExtensionOffer";

import {
  evaluateContractExtensionDecision,
} from "./evaluateContractExtensionDecision";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

function recordAcceptedExtension(
  universe: GMUniverse,
  offer: GMContractExtensionOffer
): GMUniverse {
  const team = universe.teams.find(
    entry => entry.id === offer.teamId
  )!;

  const player = universe.players.find(
    entry => entry.id === offer.playerId
  )!;

  universe.transactions.push({
    id: crypto.randomUUID(),
    date: universe.currentDate,
    type: "signing",
    teamIds: [team.id],
    playerIds: [player.id],
    description:
      team.name + " signed " + player.name +
      " to a " + offer.years +
      "-year contract extension worth $" +
      Number((
        offer.years * offer.annualSalaryMillions
      ).toFixed(3)) +
      "M beginning in " + offer.startSeason + ".",
  });

  validateUniverseRosters(
    universe.teams,
    universe.players
  );

  return universe;
}

export function executeContractExtension(
  universe: GMUniverse,
  proposal: GMContractExtensionProposal,
  projectedWar: number | null,
  minimumSalaryMillions: number = 0.8
): GMUniverse {
  const decision = evaluateContractExtensionDecision(
    universe,
    proposal,
    projectedWar,
    minimumSalaryMillions
  );

  const updated = structuredClone(universe);

  const offer: GMContractExtensionOffer = {
    ...proposal,
    id: crypto.randomUUID(),
    modelVersion: 1,
    offeredDate: updated.currentDate,
    decisionDate: updated.currentDate,
    status:
      decision.decision === "accept"
        ? "accepted"
        : decision.decision === "counter"
          ? "countered"
          : "rejected",
    ...(decision.counteroffer
      ? { counteroffer: decision.counteroffer }
      : {}),
  };

  updated.contractExtensionOffers ??= [];
  updated.contractExtensionOffers.push(offer);

  return offer.status === "accepted"
    ? recordAcceptedExtension(updated, offer)
    : updated;
}

export function resolveContractExtensionCounteroffer(
  universe: GMUniverse,
  teamId: number,
  offerId: string,
  action: "accept" | "withdraw",
  minimumSalaryMillions: number = 0.8
): GMUniverse {
  if (action !== "accept" && action !== "withdraw") {
    throw new Error("Invalid counteroffer action.");
  }

  const existing = (
    universe.contractExtensionOffers ?? []
  ).find(offer => offer.id === offerId);

  if (!existing) {
    throw new Error("Extension offer not found.");
  }

  if (existing.teamId !== teamId) {
    throw new Error("Extension belongs to another organization.");
  }

  if (
    existing.status !== "countered" ||
    !existing.counteroffer
  ) {
    throw new Error("No unresolved counteroffer.");
  }

  const updated = structuredClone(universe);

  const offer = updated.contractExtensionOffers!.find(
    entry => entry.id === offerId
  )!;

  if (action === "withdraw") {
    offer.status = "withdrawn";
    offer.decisionDate = updated.currentDate;
    return updated;
  }

  const proposal: GMContractExtensionProposal = {
    playerId: existing.playerId,
    teamId: existing.teamId,
    startSeason: existing.startSeason,
    years: existing.counteroffer.years,
    annualSalaryMillions:
      existing.counteroffer.annualSalaryMillions,
  };

  // Temporarily close this negotiation so validation
  // can check the counteroffer against current commitments.
  offer.status = "withdrawn";

  validateContractExtensionOffer(
    updated,
    proposal,
    minimumSalaryMillions
  );

  offer.years = proposal.years;
  offer.annualSalaryMillions =
    proposal.annualSalaryMillions;
  offer.status = "accepted";
  offer.decisionDate = updated.currentDate;

  return recordAcceptedExtension(updated, offer);
}
