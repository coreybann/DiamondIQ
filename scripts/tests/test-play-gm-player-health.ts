import {
  initializePlayerHealth,
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


const original = structuredClone(universe);

const initialized = initializePlayerHealth(universe);

assert.ok(initialized.playerHealth);

pass("Player health state initialized");

const health = initialized.playerHealth!;

assert.equal(health.modelVersion, 1);
assert.equal(
  health.initializedDate,
  universe.currentDate
);

pass("Health model version and date recorded");

assert.equal(
  health.fatigue.length,
  universe.players.length
);

assert.equal(
  new Set(
    health.fatigue.map(row => row.playerId)
  ).size,
  universe.players.length
);

pass("Every player receives a unique fatigue record");

assert.ok(
  health.fatigue.every(row => row.fatigue === 0)
);

pass("Players begin with neutral fatigue");

assert.ok(
  health.fatigue.every(row =>
    row.recentPlateAppearances === 0 &&
    row.recentPitchingOuts === 0 &&
    row.recentBattersFaced === 0
  )
);

pass("Initial workload counters are empty");

assert.deepEqual(health.injuries, []);
assert.deepEqual(health.injuredListRecords, []);

pass("No fabricated injury history created");

assert.equal(
  initializePlayerHealth(initialized),
  initialized
);

pass("Repeated initialization preserves health state");

const fatigued = structuredClone(initialized);

fatigued.playerHealth!.fatigue[0].fatigue = 65;

assert.equal(
  initializePlayerHealth(fatigued)
    .playerHealth!.fatigue[0].fatigue,
  65
);

pass("Existing fatigue values preserved");

const injured = structuredClone(universe);

injured.players[0].rosterStatus = "injured";

const injuredInitialized =
  initializePlayerHealth(injured);

assert.equal(
  injuredInitialized.players[0].rosterStatus,
  "injured"
);

pass("Existing injured roster status preserved");

assert.throws(() => createPlayerFatigue(-1));
assert.throws(() => createPlayerFatigue(0));
assert.throws(() => createPlayerFatigue(1.5));

pass("Invalid player IDs rejected");

const duplicate = structuredClone(universe);

duplicate.players.push(
  structuredClone(duplicate.players[0])
);

assert.throws(() =>
  initializePlayerHealth(duplicate)
);

pass("Duplicate player IDs rejected");

assert.deepEqual(
  JSON.parse(JSON.stringify(initialized)),
  initialized
);

pass("Health state supports save serialization");

assert.deepEqual(universe, original);
assert.deepEqual(initialized.players, universe.players);
assert.deepEqual(initialized.teams, universe.teams);
assert.deepEqual(
  initialized.transactions,
  universe.transactions
);

pass("Original universe and roster finances unchanged");

console.log("Players initialized:", health.fatigue.length);
console.log("ALL 13 PLAYER HEALTH CHECKS PASSED");
