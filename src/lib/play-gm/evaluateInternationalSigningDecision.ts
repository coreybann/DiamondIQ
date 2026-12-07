import type { GMUniverse } from "./universeTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  getPendingInternationalOffers,
} from "./internationalSigningOffers";

import {
  getInternationalBonusNegotiationRange,
} from "./internationalSigningBonusDemands";

export type GMInternationalSigningDecision = {
  decision: "accept" | "reject" | "wait";
  acceptedOfferId: string | null;
  rejectedOfferIds: string[];
  reason: string;
};

function dateMilliseconds(date: string): number {
  const value = new Date(date + "T00:00:00Z");

  if (
    !Number.isFinite(value.getTime()) ||
    value.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid international decision date.");
  }

  return value.getTime();
}

export function evaluateInternationalSigningDecision(
  universe: GMUniverse,
  prospectId: number,
  franchiseSeed: string
): GMInternationalSigningDecision {
  const state = universe.internationalFreeAgency;

  if (
    !state ||
    state.status !== "open" ||
    universe.currentDate < state.signingPeriodStart ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    throw new Error("International signing period is closed.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("International decision seed required.");
  }

  const matches = state.prospects.filter(
    prospect => prospect.id === prospectId
  );

  if (matches.length !== 1) {
    throw new Error("International prospect missing or duplicated.");
  }

  const prospect = matches[0];

  if (
    prospect.status !== "available" ||
    prospect.signingOrganizationId !== null ||
    state.signings.some(
      signing => signing.prospectId === prospectId
    ) ||
    state.offers.some(
      offer =>
        offer.prospectId === prospectId &&
        offer.status === "accepted"
    )
  ) {
    throw new Error("International prospect is unavailable.");
  }

  const currentTime =
    dateMilliseconds(universe.currentDate);

  const offers = getPendingInternationalOffers(
    universe,
    prospectId
  );

  if (offers.length === 0) {
    return {
      decision: "wait",
      acceptedOfferId: null,
      rejectedOfferIds: [],
      reason: "No pending offers.",
    };
  }

  if (
    new Set(offers.map(offer => offer.id)).size !==
      offers.length ||
    new Set(offers.map(offer => offer.teamId)).size !==
      offers.length
  ) {
    throw new Error("Duplicate pending international offers.");
  }

  for (const offer of offers) {
    if (
      !Number.isFinite(offer.bonusMillions) ||
      offer.bonusMillions <= 0 ||
      offer.decisionDate !== null ||
      !universe.teams.some(
        team => team.id === offer.teamId
      ) ||
      offer.offeredDate < state.signingPeriodStart ||
      dateMilliseconds(offer.offeredDate) > currentTime
    ) {
      throw new Error("Invalid pending international offer.");
    }
  }

  const range = getInternationalBonusNegotiationRange(
    prospect.expectedBonusMillions
  );

  const deadline =
    universe.currentDate === state.signingPeriodEnd;

  const earliestOfferTime = Math.min(
    ...offers.map(
      offer => dateMilliseconds(offer.offeredDate)
    )
  );

  const daysWaiting = Math.floor(
    (currentTime - earliestOfferTime) / 86400000
  );

  if (!deadline && daysWaiting < 2) {
    return {
      decision: "wait",
      acceptedOfferId: null,
      rejectedOfferIds: [],
      reason: "Prospect is reviewing competing offers.",
    };
  }

  const minimum = range.minimumBonusMillions;

  const acceptableOffers = offers.filter(
    offer => offer.bonusMillions >= minimum
  );

  const rejectedOfferIds = offers.filter(
    offer => offer.bonusMillions < minimum
  ).map(offer => offer.id);

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      state.signingYear,
      prospectId,
      "international-signing-preference",
    ])
  );

  const targetMultiplier = 0.95 + random() * 0.10;

  const target = Math.max(
    minimum,
    range.targetBonusMillions * targetMultiplier
  );

  const requiredBonus =
    deadline || daysWaiting >= 14
      ? minimum
      : daysWaiting >= 7
        ? Math.max(minimum, target * 0.90)
        : target;

  const qualified = acceptableOffers.filter(
    offer => offer.bonusMillions >= requiredBonus
  );

  if (qualified.length > 0) {
    const ranked = qualified.map(offer => {
      const preferenceRandom = createSimulationRandom(
        JSON.stringify([
          franchiseSeed,
          state.signingYear,
          prospectId,
          offer.teamId,
          "international-organization-preference",
        ])
      );

      return {
        offer,
        score:
          offer.bonusMillions *
          (0.97 + preferenceRandom() * 0.06),
      };
    }).sort(
      (a, b) =>
        b.score - a.score ||
        b.offer.bonusMillions -
          a.offer.bonusMillions ||
        a.offer.offeredDate.localeCompare(
          b.offer.offeredDate
        ) ||
        a.offer.teamId - b.offer.teamId
    );

    const winner = ranked[0].offer;

    return {
      decision: "accept",
      acceptedOfferId: winner.id,
      rejectedOfferIds: offers
        .filter(offer => offer.id !== winner.id)
        .map(offer => offer.id),
      reason: "Prospect selected a preferred signing offer.",
    };
  }

  if (deadline || rejectedOfferIds.length > 0) {
    return {
      decision: "reject",
      acceptedOfferId: null,
      rejectedOfferIds: deadline
        ? offers.map(offer => offer.id)
        : rejectedOfferIds,
      reason: "Signing bonus offers below acceptable demands.",
    };
  }

  return {
    decision: "wait",
    acceptedOfferId: null,
    rejectedOfferIds: [],
    reason: "Prospect is waiting for improved offers.",
  };
}
