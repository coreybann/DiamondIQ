import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalScoutingResources,
} from "./internationalFreeAgencyTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  getInternationalScoutingReport,
  scoutInternationalProspect,
} from "./internationalScoutingReports";

export const INTERNATIONAL_SCOUTING_RULES = {
  annualPoints: 600,
  initialDiscoveredProspects: 100,
  discoveryCost: 5,
  discoveryBatchSize: 10,
  scoutingCosts: [1, 2, 3, 4, 5],
} as const;

function validateResources(
  resources: GMInternationalScoutingResources
): void {
  if (
    !Number.isSafeInteger(resources.totalPoints) ||
    !Number.isSafeInteger(resources.usedPoints) ||
    resources.totalPoints < 0 ||
    resources.usedPoints < 0 ||
    resources.usedPoints > resources.totalPoints
  ) {
    throw new Error("Invalid international scouting resources.");
  }

  if (
    new Set(resources.discoveredProspectIds).size !==
    resources.discoveredProspectIds.length
  ) {
    throw new Error("Duplicate discovered prospect IDs.");
  }
}

export function getInternationalScoutingResources(
  universe: GMUniverse,
  teamId: number
): GMInternationalScoutingResources {
  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown scouting organization.");
  }

  const matches =
    universe.internationalFreeAgency?.scoutingResources.filter(
      entry => entry.teamId === teamId
    ) ?? [];

  if (matches.length !== 1) {
    throw new Error("Scouting resources missing or duplicated.");
  }

  validateResources(matches[0]);

  return matches[0];
}

export function getRemainingInternationalScoutingPoints(
  universe: GMUniverse,
  teamId: number
): number {
  const resources =
    getInternationalScoutingResources(universe, teamId);

  return resources.totalPoints - resources.usedPoints;
}

function requireScoutingPeriod(universe: GMUniverse) {
  const state = universe.internationalFreeAgency;

  if (
    !state ||
    state.status === "completed" ||
    universe.currentDate < state.initializedDate ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    throw new Error("International scouting period unavailable.");
  }

  return state;
}

function shuffledIds(
  ids: readonly number[],
  seed: string
): number[] {
  const result = [...ids].sort((a, b) => a - b);
  const random = createSimulationRandom(seed);

  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));

    [result[index], result[target]] =
      [result[target], result[index]];
  }

  return result;
}

export function initializeInternationalScoutingResources(
  universe: GMUniverse,
  franchiseSeed: string
): GMUniverse {
  const state = requireScoutingPeriod(universe);

  if (!franchiseSeed.trim()) {
    throw new Error("Scouting seed required.");
  }

  if (
    universe.teams.length !== 30 ||
    new Set(universe.teams.map(team => team.id)).size !== 30
  ) {
    throw new Error("Scouting requires 30 unique organizations.");
  }

  if (state.prospects.length === 0) {
    throw new Error("Generate the international prospect class first.");
  }

  if (state.scoutingResources.length > 0) {
    if (state.scoutingResources.length !== 30) {
      throw new Error("Incomplete existing scouting resources.");
    }

    for (const team of universe.teams) {
      getInternationalScoutingResources(universe, team.id);
    }

    return universe;
  }

  const updated = structuredClone(universe);

  const availableIds = state.prospects
    .filter(prospect => prospect.status === "available")
    .map(prospect => prospect.id);

  updated.internationalFreeAgency!.scoutingResources =
    updated.teams.map(team => {
      const discovered = shuffledIds(
        availableIds,
        JSON.stringify([
          franchiseSeed,
          state.signingYear,
          team.id,
          "initial-discovery",
        ])
      ).slice(
        0,
        INTERNATIONAL_SCOUTING_RULES.initialDiscoveredProspects
      );

      const existingReports = state.scoutingReports
        .filter(report => report.teamId === team.id)
        .map(report => report.prospectId);

      return {
        teamId: team.id,
        totalPoints: INTERNATIONAL_SCOUTING_RULES.annualPoints,
        usedPoints: 0,
        discoveredProspectIds: [
          ...new Set([...discovered, ...existingReports]),
        ],
      };
    });

  return updated;
}

export function discoverInternationalProspects(
  universe: GMUniverse,
  teamId: number,
  franchiseSeed: string,
  country?: string
): GMUniverse {
  const state = requireScoutingPeriod(universe);

  if (!franchiseSeed.trim()) {
    throw new Error("Scouting seed required.");
  }

  const resources =
    getInternationalScoutingResources(universe, teamId);

  const discovered = new Set(
    resources.discoveredProspectIds
  );

  const candidates = state.prospects.filter(
    prospect =>
      prospect.status === "available" &&
      prospect.signingOrganizationId === null &&
      !discovered.has(prospect.id) &&
      (!country || prospect.country === country)
  );

  if (candidates.length === 0) {
    return universe;
  }

  const cost =
    INTERNATIONAL_SCOUTING_RULES.discoveryCost;

  if (
    getRemainingInternationalScoutingPoints(
      universe,
      teamId
    ) < cost
  ) {
    throw new Error("Insufficient scouting points.");
  }

  const selected = shuffledIds(
    candidates.map(prospect => prospect.id),
    JSON.stringify([
      franchiseSeed,
      state.signingYear,
      teamId,
      resources.usedPoints,
      country ?? "all",
      "discovery",
    ])
  ).slice(
    0,
    INTERNATIONAL_SCOUTING_RULES.discoveryBatchSize
  );

  const updated = structuredClone(universe);

  const updatedResources =
    getInternationalScoutingResources(updated, teamId);

  updatedResources.discoveredProspectIds.push(
    ...selected
  );

  updatedResources.usedPoints += cost;

  validateResources(updatedResources);

  return updated;
}

export function spendInternationalScoutingPoints(
  universe: GMUniverse,
  teamId: number,
  prospectId: number,
  franchiseSeed: string
): GMUniverse {
  requireScoutingPeriod(universe);

  const resources =
    getInternationalScoutingResources(universe, teamId);

  if (!resources.discoveredProspectIds.includes(prospectId)) {
    throw new Error("Prospect has not been discovered.");
  }

  const previous = getInternationalScoutingReport(
    universe,
    teamId,
    prospectId
  );

  const level = previous?.scoutingLevel ?? 0;

  if (
    !Number.isSafeInteger(level) ||
    level < 0 ||
    level > 5
  ) {
    throw new Error("Invalid existing scouting level.");
  }

  if (level === 5) {
    return scoutInternationalProspect(
      universe,
      teamId,
      prospectId,
      franchiseSeed
    );
  }

  const cost =
    INTERNATIONAL_SCOUTING_RULES.scoutingCosts[level];

  if (
    getRemainingInternationalScoutingPoints(
      universe,
      teamId
    ) < cost
  ) {
    throw new Error("Insufficient scouting points.");
  }

  const updated = scoutInternationalProspect(
    universe,
    teamId,
    prospectId,
    franchiseSeed
  );

  const updatedResources =
    getInternationalScoutingResources(updated, teamId);

  updatedResources.usedPoints += cost;

  validateResources(updatedResources);

  return updated;
}
