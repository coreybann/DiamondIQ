import { integrateFranchiseNews } from "./integrateFranchiseNews";
import { integrateFranchiseAwards } from "./integrateFranchiseAwards";
import {
  integratePlayerCareerHistory,
} from "./integratePlayerCareerHistory";

import { activateContractExtensions } from "./activateContractExtensions";
import { expireMinorLeagueContracts } from "./expireMinorLeagueContracts";
import type {
  GMUniverse,
} from "./universeTypes";

import {
  rolloverFranchiseSeason,
} from "./rolloverFranchiseSeason";

import {
  processOffseasonContractExpirations,
} from "./processOffseasonContractExpirations";

import {
  applyAnnualPlayerAging,
} from "./applyAnnualPlayerAging";

import {
  processAnnualRetirements,
} from "./processAnnualRetirements";

import {
  initializeNextSeasonSimulation,
} from "./initializeNextSeasonSimulation";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

export function executeOffseasonRollover(
  universe: GMUniverse,
  transitionDate: string,
  franchiseSeed: string,
  confirmedPayrollPlayers: ReadonlySet<number> = new Set()
) {
  if (!franchiseSeed.trim()) {
    throw new Error("Franchise rollover seed required.");
  }

  const completedCareerUniverse =
    integrateFranchiseNews(
      integrateFranchiseAwards(
        integratePlayerCareerHistory(
          structuredClone(universe),
          true
        ),
        true
      )
    );

  const rollover = rolloverFranchiseSeason(
    completedCareerUniverse,
    transitionDate
  );

  const contracts =
    processOffseasonContractExpirations(
      activateContractExtensions(rollover.universe).universe,
      confirmedPayrollPlayers
    );

  const minorLeagueExpirations =
    expireMinorLeagueContracts(contracts.universe);

  const aging = applyAnnualPlayerAging(
    minorLeagueExpirations.universe
  );

  const preRetirementCareerUniverse =
    integratePlayerCareerHistory(aging.universe);

  const retirement = processAnnualRetirements(
    preRetirementCareerUniverse,
    franchiseSeed
  );

  const initialized =
    initializeNextSeasonSimulation(
      integratePlayerCareerHistory(retirement.universe),
      franchiseSeed
    );

  validateUniverseRosters(
    initialized.teams,
    initialized.players
  );

  if (
    initialized.season !== rollover.nextSeason ||
    initialized.currentDate !== transitionDate ||
    initialized.lastPlayerAgingSeason !== initialized.season ||
    initialized.retirementHistory?.lastProcessedSeason !==
      initialized.season ||
    initialized.gameSimulation?.season !== initialized.season
  ) {
    throw new Error(
      "Offseason rollover produced inconsistent seasonal state."
    );
  }

  const archive = initialized.seasonHistory?.archives.find(
    entry => entry.season === rollover.previousSeason
  );

  if (!archive) {
    throw new Error(
      "Completed season archive missing after rollover."
    );
  }

  return {
    universe: initialized,
    previousSeason: rollover.previousSeason,
    nextSeason: rollover.nextSeason,
    transitionDate,
    archiveCreated: rollover.archiveCreated,
    summary: {
      contracts: contracts.summary,
      minorLeagueExpirations: minorLeagueExpirations.expirations,
      aging: aging.summary,
      retirement: retirement.summary,
      scheduledGames:
        initialized.gameSimulation.games.length,
    },
    contractReviews: contracts.reviews,
    expiredPlayerIds: contracts.expiredPlayerIds,
    retirements: retirement.retirements,
  };
}
