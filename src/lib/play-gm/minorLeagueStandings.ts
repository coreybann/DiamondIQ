import type {
  GMUniverse,
} from "./universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
  type GMMinorLeagueLevel,
  type GMMinorLeagueAffiliateRecord,
} from "./minorLeagueSimulationTypes";

import {
  isMinorLeaguePlayingDay,
} from "./minorLeagueCalendar";

import {
  createMinorLeagueRandom,
  calculateMinorLeagueBattingRates,
} from "./simulateMinorLeagueHitting";

import {
  calculateMinorLeaguePitchingRates,
} from "./simulateMinorLeaguePitching";

export function updateMinorLeagueAffiliateStandings(
  previous: GMUniverse,
  current: GMUniverse,
  franchiseSeed: string
): GMUniverse {
  const state = current.minorLeagueSimulation;

  if (!state) return current;

  const date = current.currentDate;

  if (
    !state.processedDates.includes(date) ||
    previous.minorLeagueSimulation
      ?.processedDates.includes(date)
  ) {
    return current;
  }

  const records = new Map(
    state.affiliateRecords.map(record => [
      record.organizationId + ":" + record.level,
      { ...record },
    ])
  );

  const priorStatistics = new Map(
    (
      previous.minorLeagueSimulation?.statistics ?? []
    ).map(record => [
      [
        record.season,
        record.organizationId,
        record.level,
        record.playerId,
      ].join(":"),
      record,
    ])
  );

  const dailyRuns = new Map<
    string,
    { scored: number; allowed: number }
  >();

  for (const record of state.statistics) {
    if (record.season !== current.season) continue;

    const prior = priorStatistics.get(
      [
        record.season,
        record.organizationId,
        record.level,
        record.playerId,
      ].join(":")
    );

    const pa =
      (record.batting?.plateAppearances ?? 0) -
      (prior?.batting?.plateAppearances ?? 0);

    const outs =
      (record.pitching?.outsRecorded ?? 0) -
      (prior?.pitching?.outsRecorded ?? 0);

    if (pa <= 0 && outs <= 0) continue;

    const key =
      record.organizationId + ":" + record.level;

    const totals = dailyRuns.get(key) ?? {
      scored: 0,
      allowed: 0,
    };

    totals.scored += Math.max(
      0,
      (record.batting?.runs ?? 0) -
      (prior?.batting?.runs ?? 0)
    );

    totals.allowed += Math.max(
      0,
      (record.pitching?.runsAllowed ?? 0) -
      (prior?.pitching?.runsAllowed ?? 0)
    );

    dailyRuns.set(key, totals);
  }

  for (const level of GM_MINOR_LEAGUE_LEVELS) {
    if (
      !isMinorLeaguePlayingDay(
        date, current.season, level
      )
    ) continue;

    const organizations = current.teams
      .map(team => team.id)
      .filter(id => dailyRuns.has(id + ":" + level))
      .sort((a, b) => a - b);

    const random = createMinorLeagueRandom(
      [
        franchiseSeed,
        current.season,
        date,
        level,
        "standings",
      ].join(":")
    );

    for (let i = organizations.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));

      [organizations[i], organizations[j]] =
        [organizations[j], organizations[i]];
    }

    function recordResult(
      organizationId: number,
      scored: number,
      allowed: number
    ) {
      const key = organizationId + ":" + level;

      const record: GMMinorLeagueAffiliateRecord =
        records.get(key) ?? {
          organizationId,
          level,
          wins: 0,
          losses: 0,
          runsScored: 0,
          runsAllowed: 0,
        };

      record.wins += scored > allowed ? 1 : 0;
      record.losses += scored < allowed ? 1 : 0;
      record.runsScored += scored;
      record.runsAllowed += allowed;

      records.set(key, record);
    }

    for (
      let i = 0;
      i + 1 < organizations.length;
      i += 2
    ) {
      const a = organizations[i];
      const b = organizations[i + 1];

      const aRuns = dailyRuns.get(a + ":" + level)!;
      const bRuns = dailyRuns.get(b + ":" + level)!;

      let aScore = Math.round(
        (aRuns.scored + bRuns.allowed) / 2
      );

      let bScore = Math.round(
        (bRuns.scored + aRuns.allowed) / 2
      );

      if (aScore === bScore) {
        if (random() < 0.5) aScore++;
        else bScore++;
      }

      recordResult(a, aScore, bScore);
      recordResult(b, bScore, aScore);
    }
  }

  return {
    ...current,
    minorLeagueSimulation: {
      ...state,
      affiliateRecords: [...records.values()].sort(
        (a, b) =>
          a.level.localeCompare(b.level) ||
          a.organizationId - b.organizationId
      ),
    },
  };
}

export function getMinorLeagueStandings(
  universe: GMUniverse,
  level: GMMinorLeagueLevel
) {
  const records = (
    universe.minorLeagueSimulation?.affiliateRecords ?? []
  )
    .filter(record => record.level === level)
    .map(record => ({
      ...record,
      games: record.wins + record.losses,
      winningPercentage:
        record.wins + record.losses > 0
          ? record.wins / (record.wins + record.losses)
          : 0,
      runDifferential:
        record.runsScored - record.runsAllowed,
    }))
    .sort(
      (a, b) =>
        b.winningPercentage - a.winningPercentage ||
        b.runDifferential - a.runDifferential ||
        a.organizationId - b.organizationId
    );

  const leader = records[0];

  return records.map((record, index) => ({
    ...record,
    rank: index + 1,
    gamesBehind: leader
      ? (
          leader.wins - record.wins +
          record.losses - leader.losses
        ) / 2
      : 0,
  }));
}

export function getMinorLeagueBattingLeaderboard(
  universe: GMUniverse,
  level: GMMinorLeagueLevel,
  minimumPA = 0
) {
  return (
    universe.minorLeagueSimulation?.statistics ?? []
  )
    .filter(
      record =>
        record.season === universe.season &&
        record.level === level &&
        record.batting !== null &&
        record.batting.plateAppearances >= minimumPA
    )
    .map(record => ({
      playerId: record.playerId,
      organizationId: record.organizationId,
      level: record.level,
      statistics: { ...record.batting! },
      ...calculateMinorLeagueBattingRates(record.batting!),
    }))
    .sort(
      (a, b) =>
        (b.ops ?? -1) - (a.ops ?? -1) ||
        b.statistics.plateAppearances -
          a.statistics.plateAppearances ||
        a.playerId - b.playerId
    );
}

export function getMinorLeaguePitchingLeaderboard(
  universe: GMUniverse,
  level: GMMinorLeagueLevel,
  minimumOuts = 0
) {
  return (
    universe.minorLeagueSimulation?.statistics ?? []
  )
    .filter(
      record =>
        record.season === universe.season &&
        record.level === level &&
        record.pitching !== null &&
        record.pitching.outsRecorded >= minimumOuts
    )
    .map(record => ({
      playerId: record.playerId,
      organizationId: record.organizationId,
      level: record.level,
      statistics: { ...record.pitching! },
      ...calculateMinorLeaguePitchingRates(record.pitching!),
    }))
    .sort(
      (a, b) =>
        (a.era ?? Infinity) - (b.era ?? Infinity) ||
        b.statistics.outsRecorded -
          a.statistics.outsRecorded ||
        a.playerId - b.playerId
    );
}
