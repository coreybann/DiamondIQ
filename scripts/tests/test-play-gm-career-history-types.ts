import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMPlayerCareerHistory,
  GMPlayerCareerRecord,
  GMCareerSeasonRecord,
} from "../../src/lib/play-gm/playerCareerHistoryTypes";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
};

assert.equal(universe.playerCareerHistory, undefined);
pass("Legacy franchise saves remain compatible");

const career: GMPlayerCareerRecord = {
  identity: {
    playerId: 100,
    name: "Test Player",
    position: "SS",
    bats: "R",
    throws: "R",
  },
  firstTrackedDate: universe.currentDate,
  lastUpdatedDate: universe.currentDate,
  status: "active",
  debutDate: null,
  retirementDate: null,
  seasons: [],
  organizations: [],
  transactions: [],
  contracts: [],
  earnings: [],
  milestones: [],
};

assert.equal(career.identity.playerId, 100);
pass("Stable player identity supported");

assert.equal(career.debutDate, null);
pass("Unknown debut dates remain unknown");

assert.equal(career.status, "active");
pass("Active career status supported");

const season: GMCareerSeasonRecord = {
  season: 2027,
  source: "simulated",
  teamIds: [1, 2],
  regularSeasonBatting: {
    hits: 150,
    homeRuns: 25,
  },
  regularSeasonPitching: null,
  regularSeasonFielding: null,
  postseasonBatting: {
    hits: 12,
  },
  postseasonPitching: null,
  postseasonFielding: null,
  completed: true,
};

career.seasons.push(season);

assert.equal(career.seasons[0].season, 2027);
pass("Individual season records supported");

assert.equal(season.teamIds.length, 2);
pass("Multiple organizations per season supported");

assert.equal(season.regularSeasonBatting?.hits, 150);
assert.equal(season.postseasonBatting?.hits, 12);
pass("Regular season and postseason statistics remain separate");

assert.equal(season.regularSeasonPitching, null);
pass("Unavailable statistics remain unknown");

career.seasons.push({
  ...season,
  season: 2026,
  source: "historical",
});

assert.equal(career.seasons[1].source, "historical");
pass("Historical and simulated statistics distinguished");

career.organizations.push({
  teamId: 1,
  joinedDate: null,
  departedDate: "2027-07-31",
  source: "simulated",
});

assert.equal(career.organizations[0].joinedDate, null);
pass("Organization history supports unknown acquisition dates");

career.transactions.push({
  transactionId: "trade-1",
  date: "2027-07-31",
  type: "trade",
  teamIds: [1, 2],
  description: "Test trade",
});

assert.equal(career.transactions[0].type, "trade");
pass("Career transaction history supported");

career.contracts.push({
  id: "contract-1",
  teamId: 1,
  signedDate: null,
  startSeason: 2027,
  endSeason: null,
  guaranteedValueMillions: null,
  annualSalaryMillions: null,
  contractType: "major-league",
  source: "historical",
});

assert.equal(
  career.contracts[0].guaranteedValueMillions,
  null
);
pass("Unknown contract values remain unknown");

career.earnings.push({
  season: 2027,
  salaryEarnedMillions: null,
  bonusesEarnedMillions: null,
  source: "simulated",
});

assert.equal(
  career.earnings[0].salaryEarnedMillions,
  null
);
pass("Contract commitments and actual earnings remain separate");

career.milestones.push({
  id: "milestone-1",
  date: "2027-09-01",
  season: 2027,
  category: "statistical",
  description: "25 home runs",
  value: 25,
});

assert.equal(career.milestones[0].value, 25);
pass("Career milestones supported");

const retired: GMPlayerCareerRecord = {
  ...structuredClone(career),
  status: "retired",
  retirementDate: "2028-11-01",
};

assert.equal(retired.status, "retired");
assert.equal(retired.seasons.length, 2);
pass("Retired players retain career records");

const history: GMPlayerCareerHistory = {
  modelVersion: 1,
  initializedDate: universe.currentDate,
  lastUpdatedDate: universe.currentDate,
  players: [career],
};

const updated: GMUniverse = {
  ...universe,
  playerCareerHistory: history,
};

assert.equal(
  updated.playerCareerHistory?.modelVersion,
  1
);
pass("Versioned career history integrates with universe");

const restored = JSON.parse(
  JSON.stringify(updated)
) as GMUniverse;

assert.deepEqual(
  restored.playerCareerHistory,
  history
);
pass("Career history survives save serialization");

assert.equal(universe.playerCareerHistory, undefined);
pass("Original franchise remains unchanged");

assert.equal(passed, 18);

console.log();
console.log("CAREER HISTORY TYPE CHECKS: 18/18 PASS");
console.log("CAREER HISTORY TYPES: PASS");
