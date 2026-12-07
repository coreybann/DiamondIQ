import { validateContractOffer } from "./validateContractOffer";
import type {
  GMContractOffer,
  GMContractOfferOption,
} from "./contractOfferTypes";
import type { GMUniverse } from "./universeTypes";

export type GMSubmitContractOfferResult = {
  universe: GMUniverse;
  offer: GMContractOffer;
};

export function submitContractOffer(
  universe: GMUniverse,
  playerId: number,
  teamId: number,
  years: number,
  annualSalaryMillions: number,
  option?: GMContractOfferOption
): GMSubmitContractOfferResult {
  const validation = validateContractOffer(
    universe,
    playerId,
    teamId,
    years,
    annualSalaryMillions,
    option
  );

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const existingOffers = universe.contractOffers ?? [];

  const duplicate = existingOffers.some(
    (offer) =>
      offer.playerId === playerId &&
      offer.teamId === teamId &&
      offer.status === "pending"
  );

  if (duplicate) {
    throw new Error(
      "This team already has a pending offer for this player."
    );
  }

  const offer: GMContractOffer = {
    id: crypto.randomUUID(),
    playerId,
    teamId,
    years,
    annualSalaryMillions,
    totalValueMillions: Number(
      (years * annualSalaryMillions).toFixed(3)
    ),
    ...(option ? {
      option: {
        optionType: option.optionType,
        optionSalaryMillions: option.optionSalaryMillions,
      },
    } : {}),
    status: "pending",
    createdDate: universe.currentDate,
    resolvedDate: null,
  };

  return {
    universe: {
      ...universe,
      contractOffers: [
        ...existingOffers,
        offer,
      ],
    },
    offer,
  };
}
