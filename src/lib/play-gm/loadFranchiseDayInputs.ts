import {
  getSimulatedSeasonCalendar,
  getFranchisePerformanceSourceSeason,
} from "./getSimulatedSeasonCalendar";

import {
  getWaiverReportingPeriod,
} from "./getWaiverReportingPeriod";

import {
  loadSimulationPerformanceProfiles as loadDevelopmentProfiles,
} from "./loadSimulationPerformanceProfiles";

import type {
  GMLeaguePerformanceProfiles as GMDevelopmentProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  loadCalendarSimulationInputs,
} from "./integrateFranchiseGameSimulation";

import type { FranchiseSave } from "./franchiseStorage";
import type { FranchiseDayInputs } from "./advanceFranchiseDay";
import { loadWaiverReportingCalendar } from "./loadWaiverReportingCalendar";
import { loadPlayerWarProjections } from "./loadPlayerWarProjections";
import { loadLeagueHistoricalWar } from "./loadLeagueHistoricalWar";
import { evaluateFreeAgentValue } from "./evaluateFreeAgentValue";
import { getMLBSeasonCalendar } from "../mlbSeasonCalendar";
import { getCalendarReferenceSeason } from "./getCalendarReferenceSeason";

const projectionCache = new Map<
  number,
  ReturnType<typeof loadPlayerWarProjections>
>();

const historicalWarCache = new Map<
  number,
  ReturnType<typeof loadLeagueHistoricalWar>
>();

function loadCachedSeasonData<T>(
  cache: Map<number, Promise<T>>,
  season: number,
  loader: (season: number) => Promise<T>
): Promise<T> {
  const existing = cache.get(season);

  if (existing) return existing;

  const pending = loader(season);
  cache.set(season, pending);

  void pending.catch(() => {
    if (cache.get(season) === pending) {
      cache.delete(season);
    }
  });

  return pending;
}

export async function loadFranchiseDayInputs(
  franchise: FranchiseSave
): Promise<FranchiseDayInputs> {
  const universe = franchise.universe;

  if (!universe) {
    throw new Error("Franchise universe is not initialized.");
  }

  const calendarYear = getCalendarReferenceSeason(
    universe.currentDate
  );

  // Championship-season dates must match the franchise
  // season, including during the preceding offseason.
  const championshipSeason = universe.season;


  const [
    calendar,
    championshipSeasonStartDates,
    projections,
    historicalWarByPlayer,
  ] = await Promise.all([
    (
      getSimulatedSeasonCalendar(universe, championshipSeason) ??
      getMLBSeasonCalendar(championshipSeason)
    ),
    loadFranchiseWaiverCalendar(
      universe,
      calendarYear
    ),
    loadCachedSeasonData(
      projectionCache,
      getFranchisePerformanceSourceSeason(universe) + 1,
      loadPlayerWarProjections
    ),
    loadCachedSeasonData(
      historicalWarCache,
      getFranchisePerformanceSourceSeason(universe) + 1,
      loadLeagueHistoricalWar
    ),
  ]);

  const playerIds = new Set(
    (universe.dfaRecords ?? [])
      .filter(record =>
        record.status === "pending" ||
        record.status === "on-waivers" ||
        record.status === "cleared-waivers" ||
        record.status === "on-release-waivers"
      )
      .map(record => record.playerId)
  );

  // Include available free agents alongside unresolved
  // DFA players in the daily market valuation pool.
  for (const player of universe.players) {
    if (
      player.organizationId === null &&
      player.rosterStatus === "free-agent"
    ) {
      playerIds.add(player.id);
    }
  }

  const valuations: FranchiseDayInputs["valuations"] =
    universe.players
      .filter(player =>
        playerIds.has(player.id) &&
        player.age !== null &&
        (
          Number.isFinite(
            historicalWarByPlayer.get(player.id)
          ) ||
          Number.isFinite(
            projections.get(player.id)?.projectedWar
          )
        )
      )
      .map(player =>
        evaluateFreeAgentValue(
          {
            playerId: player.id,
            age: player.age!,
            position: player.position,
            war2025_2026:
              Number.isFinite(
                historicalWarByPlayer.get(player.id)
              )
                ? historicalWarByPlayer.get(player.id)!
                : projections.get(player.id)!.projectedWar * 2,
          },
          projections
        )
      );

  return {
    gameSimulationInputs:
      await loadDevelopmentCalendarInputs(universe, franchise.id),

    humanTeamId: franchise.teamId,
    regularSeasonOpeningDate: calendar.firstDate,
    regularSeasonEndDate: calendar.lastDate,
    championshipSeasonStartDates,
    valuations,
    projections,
    historicalWarByPlayer,
    protections: new Map(),
    payrollInclusionByPlayer: new Map(),
    releaseFinancialInputs: new Map(),
    releaseRemainingSalary: new Map(),
  };
}


const developmentProfileCache =
  new Map<number, Promise<GMDevelopmentProfiles>>();

async function loadDevelopmentCalendarInputs(
  universe: Parameters<
    typeof loadCalendarSimulationInputs
  >[0],
  franchiseSeed: string
) {
  const inputs =
    await loadCalendarSimulationInputs(
      universe,
      franchiseSeed
    );

  if (inputs.profiles) {
    return inputs;
  }

  const sourceSeason =
    getFranchisePerformanceSourceSeason(universe);

  let pending =
    developmentProfileCache.get(sourceSeason);

  if (!pending) {
    pending =
      loadDevelopmentProfiles(sourceSeason);

    developmentProfileCache.set(
      sourceSeason,
      pending
    );

    pending.catch(() => {
      developmentProfileCache.delete(
        sourceSeason
      );
    });
  }

  return {
    ...inputs,
    profiles: await pending,
  };
}


async function loadFranchiseWaiverCalendar(
  universe: NonNullable<FranchiseSave["universe"]>,
  year: number
): Promise<readonly string[]> {
  if (!universe.seasonHistory?.archives.length) {
    return loadWaiverReportingCalendar(
      universe.currentDate
    );
  }

  const [previous, current] = await Promise.all([
    getSimulatedSeasonCalendar(universe, year - 1) ??
      getMLBSeasonCalendar(year - 1),
    getSimulatedSeasonCalendar(universe, year) ??
      getMLBSeasonCalendar(year),
  ]);

  const dates = [
    previous.firstDate,
    current.firstDate,
  ];

  getWaiverReportingPeriod(
    universe.currentDate,
    dates
  );

  return dates;
}
