import { validateContractOffer } from "./validateContractOffer";
import type { GMContractOffer } from "./contractOfferTypes";
import type { GMUniverse } from "./universeTypes";

export type GMReviseContractOfferResult = {
  universe: GMUniverse;
  offer: GMContractOffer;
};

export function reviseContractOffer(
  universe: GMUniverse,
  offerId: string,
  years: number,
  annualSalaryMillions: number
): GMReviseContractOfferResult {
  const existingOffers = universe.contractOffers ?? [];

  const existing = existingOffers.find(
    (offer) => offer.id === offerId
  );

  if (!existing) {
    throw new Error("Contract offer not found.");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending offers can be revised.");
  }

  const validation = validateContractOffer(
    universe,
    existing.playerId,
    existing.teamId,
    years,
    annualSalaryMillions,
    existing.option
  );

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const duplicate = existingOffers.some(
    (offer) =>
      offer.id !== offerId &&
      offer.playerId === existing.playerId &&
      offer.teamId === existing.teamId &&
      offer.status === "pending"
  );

  if (duplicate) {
    throw new Error("Duplicate pending contract offers detected.");
  }

  const revised: GMContractOffer = {
    ...existing,
    lastRevisedDate: universe.currentDate,
    years,
    annualSalaryMillions,
    totalValueMillions: Number(
      (years * annualSalaryMillions).toFixed(3)
    ),
  };

  return {
    universe: {
      ...universe,
      contractOffers: existingOffers.map(
        (offer) => offer.id === offerId ? revised : offer
      ),
    },
    offer: revised,
  };
}
