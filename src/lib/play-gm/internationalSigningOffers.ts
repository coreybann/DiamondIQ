import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalSigningOffer,
} from "./internationalFreeAgencyTypes";

import {
  validateInternationalSigningOffer,
} from "./validateInternationalSigningOffer";

import {
  getInternationalBonusPoolCharge,
  getOrganizationInternationalBonusPool,
  validateInternationalBonusPool,
} from "./internationalBonusPools";

function roundMillions(value: number): number {
  return Math.round(value * 1000000) / 1000000;
}

export function getPendingInternationalOffers(
  universe: GMUniverse,
  prospectId: number
): GMInternationalSigningOffer[] {
  return (
    universe.internationalFreeAgency?.offers ?? []
  )
    .filter(
      offer =>
        offer.prospectId === prospectId &&
        offer.status === "pending"
    )
    .sort(
      (a, b) =>
        b.bonusMillions - a.bonusMillions ||
        a.offeredDate.localeCompare(b.offeredDate) ||
        a.teamId - b.teamId ||
        a.id.localeCompare(b.id)
    );
}

export function submitInternationalSigningOffer(
  universe: GMUniverse,
  teamId: number,
  prospectId: number,
  bonusMillions: number
): GMUniverse {
  const validation =
    validateInternationalSigningOffer(
      universe,
      teamId,
      prospectId,
      bonusMillions
    );

  if (!validation.valid) {
    throw new Error(
      validation.reason ??
      "Invalid international signing offer."
    );
  }

  const updated = structuredClone(universe);
  const state = updated.internationalFreeAgency!;

  const pool =
    getOrganizationInternationalBonusPool(
      updated,
      teamId
    );

  const prefix = [
    "international-offer",
    state.signingYear,
    teamId,
    prospectId,
  ].join("-");

  let sequence = 1;

  const existingIds = new Set(
    state.offers.map(offer => offer.id)
  );

  while (
    existingIds.has(prefix + "-" + sequence)
  ) {
    sequence++;
  }

  const offer: GMInternationalSigningOffer = {
    id: prefix + "-" + sequence,
    prospectId,
    teamId,
    offeredDate: updated.currentDate,
    bonusMillions,
    status: "pending",
    decisionDate: null,
  };

  pool.committedBonusMillions = roundMillions(
    pool.committedBonusMillions +
    validation.bonusPoolChargeMillions
  );

  validateInternationalBonusPool(pool);

  state.offers.push(offer);

  return updated;
}

export function withdrawInternationalSigningOffer(
  universe: GMUniverse,
  teamId: number,
  offerId: string
): GMUniverse {
  const state = universe.internationalFreeAgency;

  if (
    !state ||
    state.status !== "open" ||
    universe.currentDate < state.signingPeriodStart ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    throw new Error("International signing period is closed.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown organization.");
  }

  const matches = state.offers.filter(
    offer => offer.id === offerId
  );

  if (matches.length !== 1) {
    throw new Error("International offer missing or duplicated.");
  }

  const offer = matches[0];

  if (offer.teamId !== teamId) {
    throw new Error("Organization does not own this offer.");
  }

  if (
    offer.status !== "pending" ||
    offer.decisionDate !== null
  ) {
    throw new Error("Only pending offers may be withdrawn.");
  }

  if (universe.currentDate < offer.offeredDate) {
    throw new Error("Withdrawal predates offer submission.");
  }

  const charge =
    getInternationalBonusPoolCharge(
      offer.bonusMillions
    );

  const updated = structuredClone(universe);

  const pool =
    getOrganizationInternationalBonusPool(
      updated,
      teamId
    );

  if (pool.committedBonusMillions < charge) {
    throw new Error("Offer commitment is missing.");
  }

  pool.committedBonusMillions = roundMillions(
    pool.committedBonusMillions - charge
  );

  validateInternationalBonusPool(pool);

  const updatedOffer =
    updated.internationalFreeAgency!.offers.find(
      entry => entry.id === offerId
    )!;

  updatedOffer.status = "withdrawn";
  updatedOffer.decisionDate = updated.currentDate;

  return updated;
}
