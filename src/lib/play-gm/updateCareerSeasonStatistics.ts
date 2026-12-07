import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMSeasonStatistics,
} from "./accumulateSeasonStatistics";

import type {
  GMCareerStatistics,
  GMCareerSeasonRecord,
} from "./playerCareerHistoryTypes";

import {
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

const battingFields = [
  "games",
  "plateAppearances",
  "atBats",
  "runs",
  "hits",
  "singles",
  "doubles",
  "triples",
  "homeRuns",
  "runsBattedIn",
  "walks",
  "strikeouts",
  "hitByPitch",
  "totalBases",
] as const;

const pitchingFields = [
  "games",
  "battersFaced",
  "outsRecorded",
  "hitsAllowed",
  "runsAllowed",
  "walksAllowed",
  "strikeouts",
  "homeRunsAllowed",
  "hitBatters",
] as const;

type StatisticsRow = {
  playerId: number;
  teamId: number;
};

function combineStatistics<T extends StatisticsRow>(
  rows: readonly T[],
  fields: readonly (keyof T & string)[]
): GMCareerStatistics | null {
  if (rows.length === 0) return null;

  const totals: GMCareerStatistics = {};

  for (const field of fields) {
    let total = 0;

    for (const row of rows) {
      const value = row[field];

      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
      ) {
        throw new Error(
          "Invalid career statistic: " + field
        );
      }

      total += value;
    }

    if (!Number.isSafeInteger(total)) {
      throw new Error(
        "Career statistic exceeds safe range: " + field
      );
    }

    totals[field] = total;
  }

  return totals;
}

function indexRows<T extends StatisticsRow>(
  rows: readonly T[],
  teamIds: ReadonlySet<number>
): Map<number, T[]> {
  const indexed = new Map<number, T[]>();
  const seen = new Set<string>();

  for (const row of rows) {
    if (
      !Number.isSafeInteger(row.playerId) ||
      row.playerId <= 0 ||
      !teamIds.has(row.teamId)
    ) {
      throw new Error(
        "Invalid career statistics player or team."
      );
    }

    const key = row.playerId + ":" + row.teamId;

    if (seen.has(key)) {
      throw new Error(
        "Duplicate player-team statistics."
      );
    }

    seen.add(key);

    const existing = indexed.get(row.playerId) ?? [];
    existing.push(row);
    indexed.set(row.playerId, existing);
  }

  return indexed;
}

export function updateCareerSeasonStatistics(
  universe: GMUniverse,
  statistics: GMSeasonStatistics,
  completed = false
): GMUniverse {
  if (
    !Number.isSafeInteger(statistics.season) ||
    statistics.season <= 0 ||
    statistics.season > universe.season
  ) {
    throw new Error(
      "Invalid career statistics season."
    );
  }

  const initialized =
    initializePlayerCareerHistory(universe);

  const knownTeams = new Set(
    initialized.teams.map(team => team.id)
  );

  const rbIndex = indexRows(
    statistics.batting["regular-season"],
    knownTeams
  );

  const rpIndex = indexRows(
    statistics.pitching["regular-season"],
    knownTeams
  );

  const pbIndex = indexRows(
    statistics.batting["postseason"],
    knownTeams
  );

  const ppIndex = indexRows(
    statistics.pitching["postseason"],
    knownTeams
  );

  const playerIds = new Set([
    ...rbIndex.keys(),
    ...rpIndex.keys(),
    ...pbIndex.keys(),
    ...ppIndex.keys(),
  ]);

  const updated = structuredClone(initialized);
  const history = updated.playerCareerHistory!;

  const careers = new Map(
    history.players.map(record => [
      record.identity.playerId,
      record,
    ])
  );

  let changed = false;

  for (const playerId of playerIds) {
    const career = careers.get(playerId);

    if (!career) {
      throw new Error(
        "Missing career record for player " + playerId
      );
    }

    const rb = rbIndex.get(playerId) ?? [];
    const rp = rpIndex.get(playerId) ?? [];
    const pb = pbIndex.get(playerId) ?? [];
    const pp = ppIndex.get(playerId) ?? [];

    const teamIds = [...new Set(
      [...rb, ...rp, ...pb, ...pp].map(
        row => row.teamId
      )
    )].sort((a, b) => a - b);

    const existing = career.seasons.find(
      record => record.season === statistics.season
    );

    if (existing?.source === "historical") {
      throw new Error(
        "Cannot overwrite historical career statistics."
      );
    }

    const record: GMCareerSeasonRecord = {
      season: statistics.season,
      source: "simulated",
      teamIds,
      regularSeasonBatting:
        combineStatistics(rb, battingFields),
      regularSeasonPitching:
        combineStatistics(rp, pitchingFields),
      regularSeasonFielding:
        existing?.regularSeasonFielding ?? null,
      postseasonBatting:
        combineStatistics(pb, battingFields),
      postseasonPitching:
        combineStatistics(pp, pitchingFields),
      postseasonFielding:
        existing?.postseasonFielding ?? null,
      completed:
        completed || existing?.completed === true,
    };

    if (
      JSON.stringify(existing) === JSON.stringify(record)
    ) {
      continue;
    }

    if (existing?.completed) {
      throw new Error(
        "Cannot modify completed career season statistics."
      );
    }

    career.seasons = career.seasons.filter(
      item => item.season !== statistics.season
    );

    career.seasons.push(record);

    career.seasons.sort(
      (a, b) => a.season - b.season
    );

    career.lastUpdatedDate = updated.currentDate;

    changed = true;
  }

  if (!changed) return initialized;

  history.lastUpdatedDate = updated.currentDate;

  return updated;
}
