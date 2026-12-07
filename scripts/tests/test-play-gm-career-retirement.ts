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
  preserveRetiredPlayerCareers,
} from "../../src/lib/play-gm/preserveRetiredPlayerCareers";

import {
  calculatePlayerCareerStatistics,
} from "../../src/lib/play-gm/calculatePlayerCareerStatistics";

import {
  updateCareerContractHistory,
} from "../../src/lib/play-gm/updateCareerContractHistory";

import {
  updateCareerOrganizationHistory,
} from "../../src/lib/play-gm/updateCareerOrganizationHistory";

import {
  updateCareerMilestones,
} from "../../src/lib/play-gm/updateCareerMilestones";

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
  id: "career-signing-100",
  date: prepared.currentDate,
  type: "signing",
  teamIds: [1],
  playerIds: [100],
  description: "Player 100 signs with Team 1",
});

const tracked = updateCareerMilestones(
  updateCareerOrganizationHistory(
    updateCareerContractHistory(
      updateCareerSeasonStatistics(
        prepared,
        statistics,
        true
      )
    )
  )
);

const previousCareer =
  getPlayerCareerRecord(tracked, 100)!;

assert.equal(
  preserveRetiredPlayerCareers(tracked),
  tracked
);
pass("Franchises without retirements remain unchanged");

const retired = structuredClone(tracked);

retired.currentDate = "2027-11-05";
retired.season = 2028;

const playerSnapshot = structuredClone(
  retired.players.find(player => player.id === 100)!
);

retired.players = retired.players.filter(
  player => player.id !== 100
);

retired.teams[0].playerIds = [];

retired.retirementHistory = {
  modelVersion: 1,
  lastProcessedSeason: 2028,
  records: [
    {
      playerId: 100,
      season: 2028,
      retirementDate: retired.currentDate,
      finalAge: 40,
      probability: 0.8,
      playerSnapshot,
    },
  ],
};

const retirementSnapshot =
  structuredClone(retired);

const preserved =
  preserveRetiredPlayerCareers(retired);

const career =
  getPlayerCareerRecord(preserved, 100)!;

assert.equal(career.status, "retired");
pass("Career status updated to retired");

assert.equal(
  career.retirementDate,
  "2027-11-05"
);
pass("Retirement date preserved");

assert.equal(
  career.identity.playerId,
  100
);
assert.equal(
  career.identity.name,
  playerSnapshot.name
);
pass("Retired player identity preserved");

assert.deepEqual(
  career.seasons,
  previousCareer.seasons
);
pass("Retired player season statistics preserved");

assert.deepEqual(
  career.contracts,
  previousCareer.contracts
);
pass("Retired player contracts preserved");

assert.deepEqual(
  career.earnings,
  previousCareer.earnings
);
pass("Retired player earnings records preserved");

assert.deepEqual(
  career.transactions,
  previousCareer.transactions
);
pass("Retired player transaction history preserved");

assert.equal(
  career.organizations[0].departedDate,
  "2027-11-05"
);
pass("Final organization tenure closed");

assert.equal(
  career.organizations.filter(
    item => item.departedDate === null
  ).length,
  0
);
pass("Retired players have no open organization tenure");

const milestone = career.milestones.find(
  item => item.category === "retirement"
)!;

assert.equal(milestone.date, "2027-11-05");
assert.equal(milestone.season, 2028);
assert.equal(milestone.value, 40);
pass("Retirement milestone recorded");

assert.equal(
  career.milestones.length,
  previousCareer.milestones.length + 1
);
pass("Previous achievements remain preserved");

assert.equal(
  calculatePlayerCareerStatistics(career)
    .regularSeasonBatting?.hits,
  20
);
pass("Retired player career totals remain accessible");

assert.equal(
  preserved.players.some(
    player => player.id === 100
  ),
  false
);
pass("Retired player remains outside active universe");

assert.equal(
  preserveRetiredPlayerCareers(preserved),
  preserved
);
pass("Repeated retirement processing is idempotent");

assert.equal(
  getPlayerCareerRecord(preserved, 200)?.status,
  "active"
);
pass("Other players remain unaffected");

const legacy = structuredClone(retired);

delete legacy.playerCareerHistory;

const recovered =
  preserveRetiredPlayerCareers(legacy);

const recoveredCareer =
  getPlayerCareerRecord(recovered, 100)!;

assert.equal(
  recoveredCareer.status,
  "retired"
);
pass("Legacy retirement records recover career profiles");

assert.equal(
  recoveredCareer.identity.name,
  playerSnapshot.name
);
pass("Legacy retired player identity recovered");

assert.equal(
  recoveredCareer.seasons.length,
  0
);
pass("Unavailable historical statistics are not fabricated");

assert.equal(
  recoveredCareer.contracts.length,
  0
);
pass("Unavailable historical contracts are not fabricated");

const duplicate = structuredClone(retired);

duplicate.retirementHistory!.records.push(
  structuredClone(
    duplicate.retirementHistory!.records[0]
  )
);

assert.throws(() =>
  preserveRetiredPlayerCareers(duplicate)
);
pass("Duplicate retirement records rejected");

const invalidSnapshot = structuredClone(retired);

invalidSnapshot.retirementHistory!
  .records[0].playerSnapshot.id = 999;

assert.throws(() =>
  preserveRetiredPlayerCareers(invalidSnapshot)
);
pass("Mismatched retirement snapshots rejected");

const future = structuredClone(retired);

future.retirementHistory!
  .records[0].retirementDate = "2029-01-01";

assert.throws(() =>
  preserveRetiredPlayerCareers(future)
);
pass("Future retirement dates rejected");

const conflicting = structuredClone(preserved);

conflicting.retirementHistory!
  .records[0].retirementDate = "2027-11-04";

assert.throws(() =>
  preserveRetiredPlayerCareers(conflicting)
);
pass("Conflicting retirement dates rejected");

const activeConflict = structuredClone(retired);

activeConflict.players.push(
  structuredClone(playerSnapshot)
);

activeConflict.teams[0].playerIds = [100];

assert.throws(() =>
  preserveRetiredPlayerCareers(activeConflict)
);
pass("Active and retired player conflicts rejected");

const restored = JSON.parse(
  JSON.stringify(preserved)
) as GMUniverse;

assert.deepEqual(
  getPlayerCareerRecord(restored, 100),
  career
);
pass("Retired career profiles survive serialization");

assert.deepEqual(retired, retirementSnapshot);
assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 27);

console.log();
console.log("CAREER RETIREMENT CHECKS: 27/27 PASS");
console.log("RETIRED PLAYER CAREER PRESERVATION: PASS");
