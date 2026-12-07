import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializePlayerCareerHistory,
  getPlayerCareerRecord,
} from "../../src/lib/play-gm/initializePlayerCareerHistory";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function makePlayer(
  id: number,
  organizationId: number | null
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age: 25,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus:
      organizationId === null
        ? "free-agent"
        : "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Unknown",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };
}

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, index) => ({
      id: index + 1,
      name: "Team " + (index + 1),
      abbreviation: "T" + (index + 1),
      playerIds: index === 0 ? [100] : [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
  players: [
    makePlayer(100, 1),
    makePlayer(200, null),
  ],
  transactions: [],
};


import type {
  GMSeasonStatistics,
  GMSeasonBattingStats,
  GMSeasonPitchingStats,
} from "../../src/lib/play-gm/accumulateSeasonStatistics";

import {
  updateCareerSeasonStatistics,
} from "../../src/lib/play-gm/updateCareerSeasonStatistics";

const snapshot = structuredClone(universe);

function batting(
  teamId: number,
  overrides: Partial<GMSeasonBattingStats> = {}
): GMSeasonBattingStats {
  return {
    playerId: 100,
    teamId,
    games: 10,
    plateAppearances: 45,
    atBats: 40,
    runs: 6,
    hits: 12,
    singles: 8,
    doubles: 2,
    triples: 0,
    homeRuns: 2,
    runsBattedIn: 8,
    walks: 4,
    strikeouts: 10,
    hitByPitch: 1,
    totalBases: 20,
    ...overrides,
  };
}

function pitching(
  teamId: number,
  overrides: Partial<GMSeasonPitchingStats> = {}
): GMSeasonPitchingStats {
  return {
    playerId: 200,
    teamId,
    games: 5,
    battersFaced: 100,
    outsRecorded: 75,
    hitsAllowed: 20,
    runsAllowed: 10,
    walksAllowed: 5,
    strikeouts: 25,
    homeRunsAllowed: 3,
    hitBatters: 0,
    ...overrides,
  };
}

const statistics: GMSeasonStatistics = {
  season: 2027,
  processedGameIds: ["game-1", "game-2"],
  batting: {
    "spring-training": [
      batting(1, { hits: 100 })
    ],
    "regular-season": [
      batting(1),
      batting(2, {
        games: 5,
        plateAppearances: 23,
        atBats: 20,
        hits: 8,
        singles: 6,
        doubles: 1,
        homeRuns: 1,
        totalBases: 12,
      }),
    ],
    postseason: [
      batting(2, {
        games: 3,
        hits: 4,
        homeRuns: 1,
      }),
    ],
  },
  pitching: {
    "spring-training": [],
    "regular-season": [
      pitching(1),
      pitching(2, {
        games: 3,
        outsRecorded: 45,
        strikeouts: 15,
      }),
    ],
    postseason: [
      pitching(2, {
        games: 1,
        outsRecorded: 18,
        strikeouts: 6,
      }),
    ],
  },
};


import {
  calculatePlayerCareerStatistics,
  calculateCareerBattingRates,
  calculateCareerPitchingRates,
} from "../../src/lib/play-gm/calculatePlayerCareerStatistics";

const updated = updateCareerSeasonStatistics(
  universe, statistics, true
);

const hitter = getPlayerCareerRecord(updated, 100)!;
const pitcher = getPlayerCareerRecord(updated, 200)!;

hitter.seasons.push({
  ...structuredClone(hitter.seasons[0]),
  season: 2028,
  teamIds: [3],
  completed: false,
  regularSeasonBatting: {
    ...hitter.seasons[0].regularSeasonBatting,
    hits: 30,
    atBats: 100,
    homeRuns: 5,
    totalBases: 50,
  },
  postseasonBatting: null,
});

pitcher.seasons.push({
  ...structuredClone(pitcher.seasons[0]),
  season: 2028,
  teamIds: [3],
  completed: false,
  regularSeasonPitching: {
    ...pitcher.seasons[0].regularSeasonPitching,
    outsRecorded: 180,
    strikeouts: 60,
  },
  postseasonPitching: null,
});

const hitterSnapshot = structuredClone(hitter);
const battingCareer =
  calculatePlayerCareerStatistics(hitter);

const pitchingCareer =
  calculatePlayerCareerStatistics(pitcher);

assert.equal(battingCareer.seasonsPlayed, 2);
pass("Multiple career seasons counted");

assert.equal(battingCareer.completedSeasons, 1);
pass("Completed and ongoing seasons distinguished");

assert.equal(battingCareer.simulatedSeasons, 2);
pass("Simulated career seasons counted");

assert.equal(battingCareer.firstSeason, 2027);
assert.equal(battingCareer.lastSeason, 2028);
pass("Career season range calculated");

assert.deepEqual(battingCareer.teamIds, [1, 2, 3]);
pass("Career organizations combined");

assert.equal(
  battingCareer.regularSeasonBatting?.hits,
  50
);
pass("Career hits aggregated");

assert.equal(
  battingCareer.regularSeasonBatting?.homeRuns,
  8
);
pass("Career home runs aggregated");

assert.equal(
  battingCareer.regularSeasonBatting?.atBats,
  160
);
pass("Career at-bats aggregated");

assert.equal(
  battingCareer.battingRates.battingAverage,
  50 / 160
);
pass("Career batting average weighted by at-bats");

assert.equal(
  battingCareer.battingRates.sluggingPercentage,
  82 / 160
);
pass("Career slugging percentage calculated");

assert.equal(
  battingCareer.battingRates.isolatedPower,
  82 / 160 - 50 / 160
);
pass("Career isolated power calculated");

assert.equal(
  battingCareer.postseasonBatting?.hits,
  4
);
pass("Postseason batting totals remain separate");

assert.equal(
  battingCareer.regularSeasonPitching,
  null
);
pass("Unavailable pitching totals remain unknown");

assert.equal(
  pitchingCareer.regularSeasonPitching?.outsRecorded,
  300
);
pass("Career pitching outs aggregated");

assert.equal(
  pitchingCareer.pitchingRates.inningsPitched,
  100
);
pass("Career innings calculated from outs");

assert.equal(
  pitchingCareer.regularSeasonPitching?.strikeouts,
  100
);
pass("Career pitching strikeouts aggregated");

assert.equal(
  pitchingCareer.pitchingRates.strikeoutsPerNine,
  9
);
pass("Career strikeouts per nine calculated");

assert.equal(
  pitchingCareer.pitchingRates.whip,
  1
);
pass("Career WHIP calculated");

assert.equal(
  pitchingCareer.pitchingRates.runsAllowedPerNine,
  3.6
);
pass("Runs allowed per nine calculated");

assert.equal(
  pitchingCareer.postseasonPitching?.outsRecorded,
  18
);
pass("Postseason pitching totals remain separate");

assert.equal(
  pitchingCareer.regularSeasonPitching?.earnedRuns,
  null
);
pass("Unavailable earned runs are not fabricated");

assert.equal(
  battingCareer.battingRates.onBasePercentage,
  null
);
assert.equal(battingCareer.battingRates.ops, null);
pass("Missing sacrifice flies prevent unsupported OBP and OPS");

const completeRates = calculateCareerBattingRates({
  hits: 30,
  atBats: 100,
  walks: 10,
  hitByPitch: 2,
  sacrificeFlies: 3,
  totalBases: 50,
  plateAppearances: 115,
  strikeouts: 20,
});

assert.equal(
  completeRates.onBasePercentage,
  42 / 115
);
assert.equal(
  completeRates.ops,
  42 / 115 + 0.5
);
pass("OBP and OPS calculated when inputs are complete");

assert.equal(
  calculateCareerBattingRates({
    hits: 0,
    atBats: 0,
  }).battingAverage,
  null
);

assert.equal(
  calculateCareerPitchingRates({
    outsRecorded: 0,
    strikeouts: 0,
  }).strikeoutsPerNine,
  null
);
pass("Zero denominators handled safely");

const partial = structuredClone(hitter);
delete partial.seasons[1].regularSeasonBatting!.homeRuns;

assert.equal(
  calculatePlayerCareerStatistics(partial)
    .regularSeasonBatting?.homeRuns,
  null
);
pass("Incomplete career totals remain unknown");

const historical = structuredClone(hitter);
historical.seasons[0].source = "historical";

const mixed = calculatePlayerCareerStatistics(historical);

assert.equal(mixed.historicalSeasons, 1);
assert.equal(mixed.simulatedSeasons, 1);
pass("Historical and simulated coverage distinguished");

const empty = {
  ...structuredClone(hitter),
  seasons: [],
};

const emptyCareer = calculatePlayerCareerStatistics(empty);

assert.equal(emptyCareer.seasonsPlayed, 0);
assert.equal(emptyCareer.firstSeason, null);
assert.equal(emptyCareer.regularSeasonBatting, null);
pass("Players without statistics handled safely");

const duplicate = structuredClone(hitter);
duplicate.seasons.push(
  structuredClone(duplicate.seasons[0])
);

assert.throws(() =>
  calculatePlayerCareerStatistics(duplicate)
);
pass("Duplicate seasons rejected");

const invalid = structuredClone(hitter);
invalid.seasons[0].regularSeasonBatting!.hits = -1;

assert.throws(() =>
  calculatePlayerCareerStatistics(invalid)
);
pass("Invalid counting statistics rejected");

assert.deepEqual(hitter, hitterSnapshot);
assert.deepEqual(universe, snapshot);
pass("Career aggregation does not modify stored records");

assert.equal(passed, 30);

console.log();
console.log("CAREER AGGREGATION CHECKS: 30/30 PASS");
console.log("CAREER STATISTICS AGGREGATION: PASS");
