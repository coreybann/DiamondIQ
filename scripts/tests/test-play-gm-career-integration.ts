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
  integratePlayerCareerHistory,
} from "../../src/lib/play-gm/integratePlayerCareerHistory";

const prepared = structuredClone(universe);

prepared.players[0].contractTerms = {
  startSeason: 2027,
  endSeason: 2027,
  guaranteedYears: 1,
  annualSalaryMillions: 5,
  signedDate: "2026-12-05",
  source: "simulated-contract",
};

prepared.transactions.push({
  id: "integrated-signing",
  date: prepared.currentDate,
  type: "signing",
  teamIds: [1],
  playerIds: [100],
  description: "Integrated career signing",
});

prepared.gameSimulation = {
  modelVersion: 1,
  season: 2027,
  scheduleSource: "simulated",
  games: [],
  lastSimulatedDate: null,
  seasonStatistics: structuredClone(statistics),
};

const integrationSnapshot =
  structuredClone(prepared);

const integrated =
  integratePlayerCareerHistory(prepared);

const career =
  getPlayerCareerRecord(integrated, 100)!;

assert.equal(
  integrated.playerCareerHistory?.modelVersion,
  1
);
pass("Career history initialized automatically");

assert.equal(
  career.seasons[0].regularSeasonBatting?.hits,
  20
);
pass("Simulation statistics tracked automatically");

assert.equal(
  career.seasons[0].postseasonBatting?.hits,
  4
);
pass("Postseason statistics tracked automatically");

assert.equal(career.contracts.length, 1);
pass("Contract history tracked automatically");

assert.equal(career.transactions.length, 1);
pass("Transaction history tracked automatically");

assert.equal(career.organizations[0].teamId, 1);
pass("Organization history tracked automatically");

assert.equal(
  career.earnings[0].salaryEarnedMillions,
  null
);
pass("Actual earnings remain unknown");

assert.equal(
  integratePlayerCareerHistory(integrated),
  integrated
);
pass("Repeated integration is idempotent");

const later = structuredClone(integrated);

later.currentDate = "2027-07-01";

later.gameSimulation!.seasonStatistics!
  .batting["regular-season"][0].hits = 100;

const advanced =
  integratePlayerCareerHistory(later);

assert.equal(
  getPlayerCareerRecord(advanced, 100)
    ?.seasons[0].regularSeasonBatting?.hits,
  108
);
pass("Daily statistical changes reflected");

assert.equal(
  getPlayerCareerRecord(advanced, 100)
    ?.milestones.some(
      item => item.id.endsWith(":batting:hits:100")
    ),
  true
);
pass("Statistical milestones generated automatically");

const completed =
  integratePlayerCareerHistory(advanced, true);

assert.equal(
  getPlayerCareerRecord(completed, 100)
    ?.seasons[0].completed,
  true
);
pass("Completed season finalized automatically");

assert.equal(
  integratePlayerCareerHistory(completed),
  completed
);
pass("Finalized season remains stable");

const nextSeason = structuredClone(completed);

nextSeason.currentDate = "2027-11-05";
nextSeason.season = 2028;

delete nextSeason.gameSimulation;

const rolled =
  integratePlayerCareerHistory(nextSeason);

assert.equal(
  getPlayerCareerRecord(rolled, 100)
    ?.seasons[0].regularSeasonBatting?.hits,
  108
);
pass("Career statistics survive simulation reset");

const retiring = structuredClone(rolled);

const playerSnapshot = structuredClone(
  retiring.players.find(player => player.id === 100)!
);

retiring.players = retiring.players.filter(
  player => player.id !== 100
);

retiring.teams[0].playerIds = [];

retiring.retirementHistory = {
  modelVersion: 1,
  lastProcessedSeason: 2028,
  records: [{
    playerId: 100,
    season: 2028,
    retirementDate: retiring.currentDate,
    finalAge: 40,
    probability: 0.8,
    playerSnapshot,
  }],
};

const retired =
  integratePlayerCareerHistory(retiring);

const retiredCareer =
  getPlayerCareerRecord(retired, 100)!;

assert.equal(retiredCareer.status, "retired");
pass("Retirement automatically reflected in career history");

assert.equal(
  retiredCareer.seasons[0].regularSeasonBatting?.hits,
  108
);
pass("Retirement preserves completed statistics");

assert.equal(retiredCareer.contracts.length, 1);
pass("Retirement preserves contract history");

assert.equal(retiredCareer.transactions.length, 1);
pass("Retirement preserves transaction history");

assert.equal(
  retiredCareer.organizations[0].departedDate,
  retiring.currentDate
);
pass("Retirement closes organization tenure");

assert.equal(
  retiredCareer.milestones.some(
    item => item.category === "retirement"
  ),
  true
);
pass("Retirement achievement recorded automatically");

assert.equal(
  integratePlayerCareerHistory(retired),
  retired
);
pass("Repeated retirement integration is idempotent");

const restored = JSON.parse(
  JSON.stringify(retired)
) as GMUniverse;

assert.deepEqual(
  restored.playerCareerHistory,
  retired.playerCareerHistory
);
pass("Integrated career history survives serialization");

assert.deepEqual(prepared, integrationSnapshot);
assert.deepEqual(universe, snapshot);
pass("Integration does not mutate original franchise");

assert.equal(passed, 22);

console.log();
console.log("CAREER INTEGRATION CHECKS: 22/22 PASS");
console.log("CAREER HISTORY INTEGRATION: PASS");
