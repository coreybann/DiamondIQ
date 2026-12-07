import type {
  GMPlayerCareerRecord,
  GMCareerSeasonRecord,
  GMCareerStatistics,
} from "./playerCareerHistoryTypes";

type StatisticsCategory =
  | "regularSeasonBatting"
  | "regularSeasonPitching"
  | "postseasonBatting"
  | "postseasonPitching";

export type GMCareerBattingRates = {
  battingAverage: number | null;
  onBasePercentage: number | null;
  sluggingPercentage: number | null;
  ops: number | null;
  isolatedPower: number | null;
  walkPercentage: number | null;
  strikeoutPercentage: number | null;
};

export type GMCareerPitchingRates = {
  inningsPitched: number | null;
  whip: number | null;
  runsAllowedPerNine: number | null;
  strikeoutsPerNine: number | null;
  walksPerNine: number | null;
  homeRunsPerNine: number | null;
  strikeoutPercentage: number | null;
  walkPercentage: number | null;
};

export type GMCareerStatisticsSummary = {
  seasonsPlayed: number;
  completedSeasons: number;
  historicalSeasons: number;
  simulatedSeasons: number;
  firstSeason: number | null;
  lastSeason: number | null;
  teamIds: number[];
  regularSeasonBatting: GMCareerStatistics | null;
  regularSeasonPitching: GMCareerStatistics | null;
  postseasonBatting: GMCareerStatistics | null;
  postseasonPitching: GMCareerStatistics | null;
  battingRates: GMCareerBattingRates;
  pitchingRates: GMCareerPitchingRates;
  postseasonBattingRates: GMCareerBattingRates;
  postseasonPitchingRates: GMCareerPitchingRates;
};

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
  "sacrificeFlies",
] as const;

const pitchingFields = [
  "games",
  "battersFaced",
  "outsRecorded",
  "hitsAllowed",
  "runsAllowed",
  "earnedRuns",
  "walksAllowed",
  "strikeouts",
  "homeRunsAllowed",
  "hitBatters",
  "wins",
  "losses",
  "saves",
] as const;

function aggregate(
  seasons: readonly GMCareerSeasonRecord[],
  category: StatisticsCategory,
  fields: readonly string[]
): GMCareerStatistics | null {
  const records = seasons
    .map(season => season[category])
    .filter(
      (record): record is GMCareerStatistics =>
        record !== null
    );

  if (records.length === 0) return null;

  const totals: GMCareerStatistics = {};

  for (const field of fields) {
    let total = 0;
    let complete = true;

    for (const record of records) {
      const value = record[field];

      if (value === null || value === undefined) {
        complete = false;
        continue;
      }

      if (
        !Number.isSafeInteger(value) ||
        value < 0
      ) {
        throw new Error(
          "Invalid career counting statistic: " + field
        );
      }

      total += value;
    }

    if (!Number.isSafeInteger(total)) {
      throw new Error(
        "Career statistic exceeds safe range: " + field
      );
    }

    totals[field] = complete ? total : null;
  }

  return totals;
}

function divide(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
  multiplier = 1
): number | null {
  if (
    numerator == null ||
    denominator == null ||
    denominator <= 0
  ) {
    return null;
  }

  return numerator / denominator * multiplier;
}

function sum(
  ...values: (number | null | undefined)[]
): number | null {
  if (values.some(value => value == null)) {
    return null;
  }

  return values.reduce<number>(
    (total, value) => total + (value ?? 0),
    0
  );
}

export function calculateCareerBattingRates(
  stats: GMCareerStatistics | null
): GMCareerBattingRates {
  const battingAverage = divide(
    stats?.hits,
    stats?.atBats
  );

  const sluggingPercentage = divide(
    stats?.totalBases,
    stats?.atBats
  );

  const onBasePercentage = divide(
    sum(
      stats?.hits,
      stats?.walks,
      stats?.hitByPitch
    ),
    sum(
      stats?.atBats,
      stats?.walks,
      stats?.hitByPitch,
      stats?.sacrificeFlies
    )
  );

  return {
    battingAverage,
    onBasePercentage,
    sluggingPercentage,
    ops:
      onBasePercentage !== null &&
      sluggingPercentage !== null
        ? onBasePercentage + sluggingPercentage
        : null,
    isolatedPower:
      battingAverage !== null &&
      sluggingPercentage !== null
        ? sluggingPercentage - battingAverage
        : null,
    walkPercentage: divide(
      stats?.walks,
      stats?.plateAppearances
    ),
    strikeoutPercentage: divide(
      stats?.strikeouts,
      stats?.plateAppearances
    ),
  };
}

export function calculateCareerPitchingRates(
  stats: GMCareerStatistics | null
): GMCareerPitchingRates {
  const inningsPitched =
    stats?.outsRecorded == null
      ? null
      : stats.outsRecorded / 3;

  return {
    inningsPitched,
    whip: divide(
      sum(stats?.hitsAllowed, stats?.walksAllowed),
      inningsPitched
    ),
    runsAllowedPerNine: divide(
      stats?.runsAllowed,
      inningsPitched,
      9
    ),
    strikeoutsPerNine: divide(
      stats?.strikeouts,
      inningsPitched,
      9
    ),
    walksPerNine: divide(
      stats?.walksAllowed,
      inningsPitched,
      9
    ),
    homeRunsPerNine: divide(
      stats?.homeRunsAllowed,
      inningsPitched,
      9
    ),
    strikeoutPercentage: divide(
      stats?.strikeouts,
      stats?.battersFaced
    ),
    walkPercentage: divide(
      stats?.walksAllowed,
      stats?.battersFaced
    ),
  };
}

export function calculatePlayerCareerStatistics(
  career: GMPlayerCareerRecord
): GMCareerStatisticsSummary {
  const seen = new Set<number>();

  for (const season of career.seasons) {
    if (
      !Number.isSafeInteger(season.season) ||
      season.season <= 0 ||
      seen.has(season.season)
    ) {
      throw new Error(
        "Invalid or duplicate career season."
      );
    }

    seen.add(season.season);
  }

  const seasons = career.seasons.filter(
    season =>
      season.regularSeasonBatting !== null ||
      season.regularSeasonPitching !== null ||
      season.regularSeasonFielding !== null ||
      season.postseasonBatting !== null ||
      season.postseasonPitching !== null ||
      season.postseasonFielding !== null
  );

  const regularSeasonBatting = aggregate(
    seasons,
    "regularSeasonBatting",
    battingFields
  );

  const regularSeasonPitching = aggregate(
    seasons,
    "regularSeasonPitching",
    pitchingFields
  );

  const postseasonBatting = aggregate(
    seasons,
    "postseasonBatting",
    battingFields
  );

  const postseasonPitching = aggregate(
    seasons,
    "postseasonPitching",
    pitchingFields
  );

  const years = seasons.map(season => season.season);

  return {
    seasonsPlayed: seasons.length,
    completedSeasons: seasons.filter(
      season => season.completed
    ).length,
    historicalSeasons: seasons.filter(
      season => season.source === "historical"
    ).length,
    simulatedSeasons: seasons.filter(
      season => season.source === "simulated"
    ).length,
    firstSeason:
      years.length ? Math.min(...years) : null,
    lastSeason:
      years.length ? Math.max(...years) : null,
    teamIds: [...new Set(
      seasons.flatMap(season => season.teamIds)
    )].sort((a, b) => a - b),
    regularSeasonBatting,
    regularSeasonPitching,
    postseasonBatting,
    postseasonPitching,
    battingRates: calculateCareerBattingRates(
      regularSeasonBatting
    ),
    pitchingRates: calculateCareerPitchingRates(
      regularSeasonPitching
    ),
    postseasonBattingRates: calculateCareerBattingRates(
      postseasonBatting
    ),
    postseasonPitchingRates: calculateCareerPitchingRates(
      postseasonPitching
    ),
  };
}
