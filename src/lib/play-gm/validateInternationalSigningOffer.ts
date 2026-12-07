import type { GMUniverse } from "./universeTypes";

import {
  evaluateInternationalSigningEligibility,
} from "./evaluateInternationalSigningEligibility";

import {
  getInternationalBonusPoolCharge,
  getInternationalBonusPoolRemaining,
  getOrganizationInternationalBonusPool,
} from "./internationalBonusPools";

import {
  getInternationalScoutingResources,
} from "./internationalScoutingResources";

export type GMInternationalOfferValidation = {
  valid: boolean;
  reason: string | null;
  bonusPoolChargeMillions: number;
  remainingPoolMillions: number | null;
};

export function validateInternationalSigningOffer(
  universe: GMUniverse,
  teamId: number,
  prospectId: number,
  bonusMillions: number
): GMInternationalOfferValidation {
  function reject(
    reason: string,
    charge = 0,
    remaining: number | null = null
  ): GMInternationalOfferValidation {
    return {
      valid: false,
      reason,
      bonusPoolChargeMillions: charge,
      remainingPoolMillions: remaining,
    };
  }

  if (
    !Number.isFinite(bonusMillions) ||
    bonusMillions <= 0 ||
    !Number.isSafeInteger(
      Math.round(bonusMillions * 1000000)
    ) ||
    Math.abs(
      bonusMillions * 1000000 -
      Math.round(bonusMillions * 1000000)
    ) > 0.000001
  ) {
    return reject("Invalid signing bonus amount.");
  }

  const eligibility =
    evaluateInternationalSigningEligibility(
      universe,
      teamId,
      prospectId
    );

  if (!eligibility.eligible) {
    return reject(
      eligibility.reason ??
      "International prospect is ineligible."
    );
  }

  const state = universe.internationalFreeAgency!;

  if (
    state.offers.some(
      offer =>
        offer.prospectId === prospectId &&
        offer.status === "accepted"
    )
  ) {
    return reject(
      "Prospect already has an accepted signing offer."
    );
  }

  if (
    state.offers.some(
      offer =>
        offer.teamId === teamId &&
        offer.prospectId === prospectId &&
        offer.status === "pending"
    )
  ) {
    return reject(
      "Organization already has a pending offer."
    );
  }

  try {
    const resources =
      getInternationalScoutingResources(
        universe,
        teamId
      );

    if (
      !resources.discoveredProspectIds.includes(
        prospectId
      )
    ) {
      return reject(
        "Organization has not discovered this prospect."
      );
    }

    const pool =
      getOrganizationInternationalBonusPool(
        universe,
        teamId
      );

    const remaining =
      getInternationalBonusPoolRemaining(pool);

    const charge =
      getInternationalBonusPoolCharge(bonusMillions);

    if (charge > remaining) {
      return reject(
        "Insufficient international bonus pool funds.",
        charge,
        remaining
      );
    }

    return {
      valid: true,
      reason: null,
      bonusPoolChargeMillions: charge,
      remainingPoolMillions: remaining,
    };
  } catch (error) {
    return reject(
      error instanceof Error
        ? error.message
        : "International offer validation failed."
    );
  }
}
