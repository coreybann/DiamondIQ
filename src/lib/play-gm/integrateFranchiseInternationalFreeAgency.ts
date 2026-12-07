import type { GMUniverse } from "./universeTypes";

import {
  advanceInternationalSigningCalendar,
} from "./internationalSigningCalendar";

import {
  generateInternationalProspects,
} from "./generateInternationalProspects";

import {
  initializeInternationalBonusPools,
} from "./internationalBonusPools";

import {
  initializeInternationalScoutingResources,
} from "./internationalScoutingResources";

import {
  runAIInternationalScouting,
} from "./runAIInternationalScouting";

import {
  runAIInternationalSignings,
} from "./runAIInternationalSignings";

export function integrateFranchiseInternationalFreeAgency(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
) {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("International franchise seed required.");
  }

  let updated =
    advanceInternationalSigningCalendar(universe);

  if (
    updated.internationalFreeAgency &&
    updated.internationalFreeAgency.status !== "completed"
  ) {
    updated = generateInternationalProspects(
      updated,
      franchiseSeed
    );

    updated = initializeInternationalBonusPools(
      updated
    );

    updated = initializeInternationalScoutingResources(
      updated,
      franchiseSeed
    );
  }

  const scouting = runAIInternationalScouting(
    updated,
    humanTeamId,
    franchiseSeed
  );

  const signings = runAIInternationalSignings(
    scouting.universe,
    humanTeamId,
    franchiseSeed
  );

  return {
    universe: signings.universe,
    organizationsScouted:
      scouting.organizationsScouted,
    prospectsDiscovered:
      scouting.prospectsDiscovered,
    evaluationsCompleted:
      scouting.evaluationsCompleted,
    scoutingPointsSpent:
      scouting.pointsSpent,
    offersSubmitted:
      signings.offersSubmitted,
    signingsCompleted:
      signings.signingsCompleted,
    humanSigningsCompleted:
      signings.humanSigningsCompleted,
    aiSigningsCompleted:
      signings.aiSigningsCompleted,
    rejectedOffers:
      signings.rejectedOffers,
  };
}
