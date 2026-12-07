import {
  generateInternationalSigningBonusDemand,
} from "./internationalSigningBonusDemands";

import {
  generateInternationalProspectAttributes,
} from "./internationalProspectAttributes";

import {
  calculateInternationalSigningAge,
} from "./evaluateInternationalSigningEligibility";

import {
  selectInternationalCountry,
  generateInternationalProspectName,
  generateInternationalBirthDate,
} from "./internationalProspectDemographics";

import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalProspect,
} from "./internationalFreeAgencyTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  evaluateInternationalProspectEligibility,
} from "./evaluateInternationalSigningEligibility";

export const DEFAULT_INTERNATIONAL_CLASS_SIZE = 1200;

export function generateInternationalProspects(
  universe: GMUniverse,
  franchiseSeed: string,
  classSize = DEFAULT_INTERNATIONAL_CLASS_SIZE
): GMUniverse {
  const state = universe.internationalFreeAgency;

  if (!state || state.status === "completed") {
    throw new Error(
      "An active or scheduled international signing period is required."
    );
  }

  if (!franchiseSeed.trim()) {
    throw new Error("International generation seed required.");
  }

  if (
    !Number.isSafeInteger(classSize) ||
    classSize < 1 ||
    classSize > 5000
  ) {
    throw new Error("Invalid international prospect class size.");
  }

  if (
    !Number.isSafeInteger(state.signingYear) ||
    state.signingYear < 1901 ||
    state.signingYear > 9999
  ) {
    throw new Error("Invalid international signing year.");
  }

  if (state.prospects.length > 0) {
    if (
      new Set(
        state.prospects.map(prospect => prospect.id)
      ).size !== state.prospects.length
    ) {
      throw new Error("Duplicate international prospect IDs.");
    }

    return universe;
  }

  if (
    state.offers.length > 0 ||
    state.signings.length > 0 ||
    state.scoutingReports.length > 0
  ) {
    throw new Error(
      "Cannot regenerate an international class after activity."
    );
  }

  const occupiedIds = new Set<number>(
    universe.players.map(player => player.id)
  );

  for (const prospect of universe.amateurDraft?.prospects ?? []) {
    const numericId = Number(prospect.id);

    if (Number.isSafeInteger(numericId) && numericId > 0) {
      occupiedIds.add(numericId);
    }
  }

  for (
    const period of
    universe.internationalFreeAgencyHistory?.completedPeriods ?? []
  ) {
    for (const prospect of period.prospects) {
      occupiedIds.add(prospect.id);
    }

    for (const signing of period.signings) {
      occupiedIds.add(signing.playerId);
    }
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "international-prospects",
      state.signingYear,
    ])
  );

  const positions = [
    "C", "1B", "2B", "3B", "SS",
    "LF", "CF", "RF", "SP", "RP",
  ];

  function choose<T>(values: readonly T[]): T {
    return values[Math.floor(random() * values.length)];
  }

  const prospects: GMInternationalProspect[] = [];

  let nextId =
    100000000 + state.signingYear * 10000;

  for (let index = 0; index < classSize; index++) {
    while (occupiedIds.has(nextId)) {
      nextId++;
    }

    const id = nextId++;
    occupiedIds.add(id);

    const country =
      selectInternationalCountry(random);

    const birthDate =
      generateInternationalBirthDate(
        state.signingYear,
        random
      );

    const age = calculateInternationalSigningAge(
      birthDate,
      state.signingPeriodStart
    );

    if (age === null) {
      throw new Error("Invalid generated prospect age.");
    }

    const attributes =
      generateInternationalProspectAttributes(
        age,
        random
      );

    const prospect: GMInternationalProspect = {
      id,
      name: generateInternationalProspectName(
        country,
        random
      ),
      country,
      birthDate,
      position: choose(positions),
      bats: choose(["L", "R", "S"] as const),
      throws: choose(["L", "R"] as const),
      signingYear: state.signingYear,
      overallPotential: attributes.overallPotential,
      currentAbility: attributes.currentAbility,
      expectedBonusMillions:
        generateInternationalSigningBonusDemand(
          attributes.overallPotential,
          attributes.currentAbility,
          age,
          random
        ),
      status: "available",
      signingOrganizationId: null,
    };

    const eligibility =
      evaluateInternationalProspectEligibility(
        prospect,
        state.signingYear,
        state.signingPeriodStart
      );

    if (!eligibility.eligible) {
      throw new Error(
        "Generated ineligible international prospect: " +
        eligibility.reason
      );
    }

    prospects.push(prospect);
  }

  const updated = structuredClone(universe);

  updated.internationalFreeAgency!.prospects =
    prospects;

  return updated;
}
