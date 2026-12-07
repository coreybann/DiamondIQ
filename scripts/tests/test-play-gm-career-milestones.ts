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
  updateCareerMilestones,
} from "../../src/lib/play-gm/updateCareerMilestones";

const initialized = updateCareerSeasonStatistics(
  universe, statistics
);

const prepared = structuredClone(initialized);

prepared.currentDate = "2027-07-01";

const hitter = prepared.playerCareerHistory!.players
  .find(record => record.identity.playerId === 100)!;

const pitcher = prepared.playerCareerHistory!.players
  .find(record => record.identity.playerId === 200)!;

hitter.seasons[0].regularSeasonBatting = {
  ...hitter.seasons[0].regularSeasonBatting,
  hits: 500,
  homeRuns: 100,
  runsBattedIn: 300,
  runs: 250,
  doubles: 100,
};

pitcher.seasons[0].regularSeasonPitching = {
  ...pitcher.seasons[0].regularSeasonPitching,
  strikeouts: 1000,
  outsRecorded: 3000,
};

const preparedSnapshot = structuredClone(prepared);

const updated = updateCareerMilestones(prepared);

const battingCareer =
  getPlayerCareerRecord(updated, 100)!;

const pitchingCareer =
  getPlayerCareerRecord(updated, 200)!;

function hasMilestone(
  playerId: number,
  suffix: string
): boolean {
  return getPlayerCareerRecord(updated, playerId)!
    .milestones.some(
      item => item.id.endsWith(suffix)
    );
}

assert.equal(
  hasMilestone(100, ":batting:hits:100"),
  true
);
pass("100-hit milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:hits:500"),
  true
);
pass("500-hit milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:hits:1000"),
  false
);
pass("Unreached hit milestones excluded");

assert.equal(
  hasMilestone(100, ":batting:homeRuns:50"),
  true
);
pass("50-home-run milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:homeRuns:100"),
  true
);
pass("100-home-run milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:runsBattedIn:100"),
  true
);
pass("RBI milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:runs:100"),
  true
);
pass("Runs scored milestone recognized");

assert.equal(
  hasMilestone(100, ":batting:doubles:100"),
  true
);
pass("Doubles milestone recognized");

assert.equal(
  hasMilestone(200, ":pitching:strikeouts:1000"),
  true
);
pass("Pitching strikeout milestone recognized");

assert.equal(
  hasMilestone(200, ":pitching:strikeouts:1500"),
  false
);
pass("Unreached pitching milestones excluded");

const inningsMilestone =
  pitchingCareer.milestones.find(
    item =>
      item.id.endsWith(
        ":pitching:outsRecorded:3000"
      )
  )!;

assert.equal(inningsMilestone.value, 1000);
pass("Innings milestones calculated from pitching outs");

assert.equal(
  battingCareer.milestones.every(
    item => item.category === "statistical"
  ),
  true
);
pass("Milestone category recorded");

assert.equal(
  battingCareer.milestones.every(
    item => item.date === "2027-07-01"
  ),
  true
);
pass("Milestone recognition date recorded");

assert.equal(
  battingCareer.milestones.every(
    item => item.season === 2027
  ),
  true
);
pass("Milestone recognition season recorded");

assert.equal(
  updateCareerMilestones(updated),
  updated
);
pass("Repeated updates do not duplicate milestones");

const later = structuredClone(updated);

later.currentDate = "2027-09-01";

later.playerCareerHistory!.players
  .find(record => record.identity.playerId === 100)!
  .seasons[0].regularSeasonBatting!.hits = 1000;

const advanced = updateCareerMilestones(later);

const advancedCareer =
  getPlayerCareerRecord(advanced, 100)!;

assert.equal(
  advancedCareer.milestones.length,
  battingCareer.milestones.length + 1
);
pass("New milestones added as career totals increase");

assert.equal(
  advancedCareer.milestones.find(
    item => item.id.endsWith(":batting:hits:500")
  )?.date,
  "2027-07-01"
);
pass("Previous milestone dates preserved");

assert.equal(
  advancedCareer.milestones.find(
    item => item.id.endsWith(":batting:hits:1000")
  )?.date,
  "2027-09-01"
);
pass("New milestone recognition date preserved");

const postseasonOnly = structuredClone(initialized);

postseasonOnly.playerCareerHistory!.players
  .find(record => record.identity.playerId === 100)!
  .seasons[0].postseasonBatting!.hits = 3000;

assert.equal(
  getPlayerCareerRecord(
    updateCareerMilestones(postseasonOnly),
    100
  )?.milestones.length,
  0
);
pass("Postseason statistics excluded from regular season milestones");

const missing = structuredClone(prepared);

missing.playerCareerHistory!.players
  .find(record => record.identity.playerId === 100)!
  .seasons[0].regularSeasonBatting!.hits = null;

assert.equal(
  getPlayerCareerRecord(
    updateCareerMilestones(missing),
    100
  )?.milestones.some(
    item => item.id.includes(":batting:hits:")
  ),
  false
);
pass("Unknown statistics do not trigger milestones");

const duplicate = structuredClone(updated);

const duplicateCareer =
  duplicate.playerCareerHistory!.players.find(
    record => record.identity.playerId === 100
  )!;

duplicateCareer.milestones.push(
  structuredClone(duplicateCareer.milestones[0])
);

assert.throws(() =>
  updateCareerMilestones(duplicate)
);
pass("Duplicate milestone records rejected");

const retired = structuredClone(updated);

retired.players = retired.players.filter(
  player => player.id !== 100
);

retired.teams[0].playerIds = [];

const retiredCareer =
  retired.playerCareerHistory!.players.find(
    record => record.identity.playerId === 100
  )!;

retiredCareer.status = "retired";
retiredCareer.retirementDate = retired.currentDate;

assert.deepEqual(
  getPlayerCareerRecord(
    updateCareerMilestones(retired),
    100
  ),
  retiredCareer
);
pass("Retired player milestones preserved");

const restored = JSON.parse(
  JSON.stringify(updated)
) as GMUniverse;

assert.deepEqual(
  restored.playerCareerHistory,
  updated.playerCareerHistory
);
pass("Career milestones survive serialization");

assert.deepEqual(prepared, preparedSnapshot);
assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 24);

console.log();
console.log("CAREER MILESTONE CHECKS: 24/24 PASS");
console.log("CAREER MILESTONES: PASS");
