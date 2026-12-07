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

const updated = updateCareerSeasonStatistics(
  universe, statistics
);

const hitter = getPlayerCareerRecord(updated, 100)!;
const pitcher = getPlayerCareerRecord(updated, 200)!;

const season = hitter.seasons[0];
const pitchingSeason = pitcher.seasons[0];

assert.equal(season.season, 2027);
pass("Season statistics recorded");

assert.equal(season.source, "simulated");
pass("Simulated statistics identified correctly");

assert.deepEqual(season.teamIds, [1, 2]);
pass("Multiple organizations preserved");

assert.equal(season.regularSeasonBatting?.hits, 20);
pass("Batting totals combined across organizations");

assert.equal(season.regularSeasonBatting?.homeRuns, 3);
pass("Home runs combined correctly");

assert.equal(season.regularSeasonBatting?.games, 15);
pass("Games played combined correctly");

assert.equal(season.regularSeasonBatting?.atBats, 60);
pass("At-bats combined correctly");

assert.equal(season.postseasonBatting?.hits, 4);
pass("Postseason batting remains separate");

assert.equal(
  pitchingSeason.regularSeasonPitching?.outsRecorded,
  120
);
pass("Pitching outs combined across organizations");

assert.equal(
  pitchingSeason.regularSeasonPitching?.strikeouts,
  40
);
pass("Pitching strikeouts combined correctly");

assert.equal(
  pitchingSeason.postseasonPitching?.outsRecorded,
  18
);
pass("Postseason pitching remains separate");

assert.equal(season.regularSeasonBatting?.hits, 20);
pass("Spring training excluded from career totals");

assert.equal(season.regularSeasonPitching, null);
pass("Unavailable pitching statistics remain unknown");

assert.equal(pitchingSeason.regularSeasonBatting, null);
pass("Unavailable batting statistics remain unknown");

assert.equal(season.regularSeasonFielding, null);
pass("Unavailable fielding statistics remain unknown");

assert.equal(
  updateCareerSeasonStatistics(updated, statistics),
  updated
);
pass("Repeated snapshots do not double-count statistics");

const later = structuredClone(statistics);
later.batting["regular-season"][0].hits = 15;

const refreshed = updateCareerSeasonStatistics(
  updated, later
);

assert.equal(
  getPlayerCareerRecord(refreshed, 100)
    ?.seasons[0].regularSeasonBatting?.hits,
  23
);
pass("Updated snapshots replace previous totals");

const completed = updateCareerSeasonStatistics(
  updated, statistics, true
);

assert.equal(
  getPlayerCareerRecord(completed, 100)
    ?.seasons[0].completed,
  true
);
pass("Completed seasons can be finalized");

assert.equal(
  updateCareerSeasonStatistics(
    completed, statistics, true
  ),
  completed
);
pass("Completed snapshots are idempotent");

assert.throws(() =>
  updateCareerSeasonStatistics(completed, later)
);
pass("Completed season statistics protected");

const duplicate = structuredClone(statistics);

duplicate.batting["regular-season"].push(
  duplicate.batting["regular-season"][0]
);

assert.throws(() =>
  updateCareerSeasonStatistics(updated, duplicate)
);
pass("Duplicate player-team statistics rejected");

const invalidTeam = structuredClone(statistics);
invalidTeam.batting["regular-season"][0].teamId = 999;

assert.throws(() =>
  updateCareerSeasonStatistics(updated, invalidTeam)
);
pass("Unknown statistics organizations rejected");

const invalidValue = structuredClone(statistics);
invalidValue.batting["regular-season"][0].hits = -1;

assert.throws(() =>
  updateCareerSeasonStatistics(updated, invalidValue)
);
pass("Negative counting statistics rejected");

assert.throws(() =>
  updateCareerSeasonStatistics(updated, {
    ...statistics,
    season: 2028,
  })
);
pass("Future season statistics rejected");

const historical = structuredClone(updated);

historical.playerCareerHistory!.players
  .find(record => record.identity.playerId === 100)!
  .seasons[0].source = "historical";

assert.throws(() =>
  updateCareerSeasonStatistics(historical, statistics)
);
pass("Historical statistics protected");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 26);

console.log();
console.log("CAREER SEASON STATISTICS CHECKS: 26/26 PASS");
console.log("CAREER SEASON STATISTICS: PASS");
