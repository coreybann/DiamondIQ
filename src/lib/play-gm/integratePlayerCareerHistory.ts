import type {
  GMUniverse,
} from "./universeTypes";

import {
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

import {
  updateCareerSeasonStatistics,
} from "./updateCareerSeasonStatistics";

import {
  updateCareerOrganizationHistory,
} from "./updateCareerOrganizationHistory";

import {
  updateCareerContractHistory,
} from "./updateCareerContractHistory";

import {
  updateCareerMilestones,
} from "./updateCareerMilestones";

import {
  preserveRetiredPlayerCareers,
} from "./preserveRetiredPlayerCareers";

export function integratePlayerCareerHistory(
  universe: GMUniverse,
  completeCurrentSeason = false
): GMUniverse {
  let updated =
    initializePlayerCareerHistory(universe);

  updated = preserveRetiredPlayerCareers(updated);

  const statistics =
    updated.gameSimulation?.seasonStatistics;

  if (statistics) {
    updated = updateCareerSeasonStatistics(
      updated,
      statistics,
      completeCurrentSeason
    );
  }

  updated = updateCareerOrganizationHistory(updated);

  updated = updateCareerContractHistory(updated);

  updated = updateCareerMilestones(updated);

  return updated;
}
