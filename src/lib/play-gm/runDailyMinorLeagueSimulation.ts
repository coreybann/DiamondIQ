import {
  updateMinorLeagueAffiliateStandings,
} from "./minorLeagueStandings";

import type {
  GMUniverse,
} from "./universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
  type GMMinorLeaguePlayerStatistics,
} from "./minorLeagueSimulationTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "./manageMinorLeagueAssignments";

import {
  isMinorLeaguePlayingDay,
} from "./minorLeagueCalendar";

import {
  allocateMinorLeaguePlayingTime,
} from "./allocateMinorLeaguePlayingTime";

import {
  projectMinorLeaguePerformance,
} from "./projectMinorLeaguePerformance";

import {
  createEmptyMinorLeagueBattingStats,
  simulateMinorLeagueHitting,
  accumulateMinorLeagueBattingStats,
} from "./simulateMinorLeagueHitting";

import {
  createEmptyMinorLeaguePitchingStats,
  simulateMinorLeaguePitching,
  accumulateMinorLeaguePitchingStats,
} from "./simulateMinorLeaguePitching";

export type GMMinorLeagueDailyResult = {
  universe: GMUniverse;
  processed: boolean;
  affiliatesSimulated: number;
  hittersSimulated: number;
  pitchersSimulated: number;
  plateAppearances: number;
  pitchingOuts: number;
};

function statisticsKey(
  record: Pick<
    GMMinorLeaguePlayerStatistics,
    "playerId" | "organizationId" | "level" | "season"
  >
): string {
  return [
    record.season,
    record.organizationId,
    record.level,
    record.playerId,
  ].join(":");
}

export function runDailyMinorLeagueSimulation(
  universe: GMUniverse,
  franchiseSeed: string
): GMMinorLeagueDailyResult {
  const date = universe.currentDate;

  const result: GMMinorLeagueDailyResult = {
    universe,
    processed: false,
    affiliatesSimulated: 0,
    hittersSimulated: 0,
    pitchersSimulated: 0,
    plateAppearances: 0,
    pitchingOuts: 0,
  };

  if (!franchiseSeed.trim()) {
    throw new Error("Minor league simulation seed required.");
  }

  const synchronized =
    synchronizeMinorLeagueAssignments(universe);

  const state = synchronized.minorLeagueSimulation!;

  result.universe = synchronized;

  const playingLevels = GM_MINOR_LEAGUE_LEVELS.filter(
    level =>
      isMinorLeaguePlayingDay(
        date,
        synchronized.season,
        level
      )
  );

  if (state.processedDates.includes(date)) {
    return result;
  }

  if (
    state.lastSimulatedDate !== null &&
    date < state.lastSimulatedDate
  ) {
    throw new Error(
      "Cannot simulate an earlier minor league date."
    );
  }

  if (playingLevels.length === 0) {
    return result;
  }

  const statistics = new Map(
    state.statistics.map(record => [
      statisticsKey(record),
      structuredClone(record),
    ])
  );

  const players = new Map(
    synchronized.players.map(player => [
      player.id,
      player,
    ])
  );

  const occupiedAffiliates = new Set(
    state.assignments.map(
      assignment =>
        assignment.organizationId +
        ":" +
        assignment.level
    )
  );

  for (const team of synchronized.teams) {
    for (const level of playingLevels) {
      if (
        !occupiedAffiliates.has(
          team.id + ":" + level
        )
      ) continue;

      const workloads =
        allocateMinorLeaguePlayingTime(
          synchronized,
          team.id,
          level,
          franchiseSeed
        );

      if (workloads.length === 0) continue;

      result.affiliatesSimulated++;

      for (const workload of workloads) {
        const player = players.get(workload.playerId);

        if (
          !player ||
          player.organizationId !== team.id
        ) {
          throw new Error(
            "Invalid minor league player ownership."
          );
        }

        const projection =
          projectMinorLeaguePerformance(
            player,
            level
          );

        const identity = {
          playerId: player.id,
          organizationId: team.id,
          level,
          season: synchronized.season,
        };

        const key = statisticsKey(identity);

        const record =
          statistics.get(key) ?? {
            ...identity,
            batting: null,
            pitching: null,
          };

        const seed = [
          franchiseSeed,
          synchronized.season,
          date,
          team.id,
          level,
          player.id,
        ].join(":");

        if (
          projection.hitting &&
          workload.plateAppearances > 0
        ) {
          const daily = simulateMinorLeagueHitting(
            projection.hitting,
            workload.plateAppearances,
            seed + ":hitting"
          );

          record.batting =
            accumulateMinorLeagueBattingStats(
              record.batting ??
                createEmptyMinorLeagueBattingStats(),
              daily
            );

          result.hittersSimulated++;
          result.plateAppearances +=
            daily.plateAppearances;
        }

        if (
          projection.pitching &&
          workload.pitchingOuts > 0
        ) {
          const daily = simulateMinorLeaguePitching(
            projection.pitching,
            workload.pitchingOuts,
            workload.started,
            seed + ":pitching"
          );

          record.pitching =
            accumulateMinorLeaguePitchingStats(
              record.pitching ??
                createEmptyMinorLeaguePitchingStats(),
              daily
            );

          result.pitchersSimulated++;
          result.pitchingOuts += daily.outsRecorded;
        }

        statistics.set(key, record);
      }
    }
  }

  result.universe = {
    ...synchronized,
    minorLeagueSimulation: {
      ...state,
      statistics: [...statistics.values()].sort(
        (a, b) =>
          a.season - b.season ||
          a.organizationId - b.organizationId ||
          a.level.localeCompare(b.level) ||
          a.playerId - b.playerId
      ),
      lastSimulatedDate: date,
      processedDates: [
        ...state.processedDates,
        date,
      ],
    },
  };

  result.universe =
    updateMinorLeagueAffiliateStandings(
      synchronized,
      result.universe,
      franchiseSeed
    );

  result.processed = true;

  return result;
}

export function getMinorLeaguePlayerStatistics(
  universe: GMUniverse,
  playerId: number,
  season = universe.season
): GMMinorLeaguePlayerStatistics[] {
  return structuredClone(
    (
      universe.minorLeagueSimulation?.statistics ?? []
    ).filter(
      record =>
        record.playerId === playerId &&
        record.season === season
    )
  );
}
