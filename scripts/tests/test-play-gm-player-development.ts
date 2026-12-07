import {
  initializePlayerDevelopment,
  createPlayerDevelopmentRecord,
  getDevelopmentStage,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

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

const initialized =
  initializePlayerDevelopment(universe);

const development =
  initialized.playerDevelopment!;

assert.equal(
  development.records.length,
  universe.players.length
);

pass("League-wide development records initialized");

assert.equal(development.modelVersion, 1);

assert.equal(
  development.initializedDate,
  universe.currentDate
);

pass("Development metadata initialized");

assert.equal(
  new Set(
    development.records.map(row => row.playerId)
  ).size,
  universe.players.length
);

pass("Development records uniquely identify players");

assert.ok(
  development.records.every(
    row =>
      row.baselineTalent === null &&
      row.currentTalent === null &&
      row.potentialTalent === null &&
      row.ratingSource === "unknown"
  )
);

pass("Unverified talent ratings are not fabricated");

assert.ok(
  development.records.every(row => {
    const player = players.find(
      item => item.id === row.playerId
    )!;

    const pitcher = ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase());

    return row.role === (
      pitcher ? "pitcher" : "hitter"
    );
  })
);

pass("Hitter and pitcher roles correctly assigned");

assert.equal(getDevelopmentStage(19), "prospect");
assert.equal(getDevelopmentStage(23), "prospect");
assert.equal(getDevelopmentStage(24), "developing");
assert.equal(getDevelopmentStage(26), "developing");
assert.equal(getDevelopmentStage(27), "prime");
assert.equal(getDevelopmentStage(31), "prime");
assert.equal(getDevelopmentStage(32), "declining");
assert.equal(getDevelopmentStage(40), "declining");

pass("Development age stages correctly classified");

assert.equal(getDevelopmentStage(null), null);

pass("Unknown player age preserved");

assert.throws(() => getDevelopmentStage(-1));
assert.throws(() => getDevelopmentStage(NaN));

pass("Invalid player ages rejected");

assert.equal(
  initializePlayerDevelopment(initialized),
  initialized
);

pass("Repeated initialization is idempotent");

const updated = structuredClone(initialized);

updated.playerDevelopment!.records[0].currentTalent = 55;

const newPlayer: GMPlayer = {
  ...players[0],
  id: 990001,
  name: "Development Test Prospect",
  age: 19,
  organizationId: null,
  rosterStatus: "free-agent",
  onActiveRoster: false,
  onFortyMan: false,
};

updated.players.push(newPlayer);

const expanded =
  initializePlayerDevelopment(updated);

assert.equal(
  expanded.playerDevelopment!.records.length,
  universe.players.length + 1
);

assert.equal(
  expanded.playerDevelopment!.records.find(
    row => row.playerId === newPlayer.id
  )!.stage,
  "prospect"
);

pass("New players receive development records");

assert.equal(
  expanded.playerDevelopment!.records[0].currentTalent,
  55
);

pass("Existing development ratings preserved");

assert.throws(() =>
  initializePlayerDevelopment({
    ...universe,
    players: [...players, players[0]],
  })
);

pass("Duplicate player IDs rejected");

const duplicate = structuredClone(initialized);

duplicate.playerDevelopment!.records.push(
  duplicate.playerDevelopment!.records[0]
);

assert.throws(() =>
  initializePlayerDevelopment(duplicate)
);

pass("Duplicate development records rejected");

assert.throws(() =>
  createPlayerDevelopmentRecord(
    { ...players[0], id: -1 },
    universe.season
  )
);

assert.throws(() =>
  createPlayerDevelopmentRecord(
    players[0],
    0
  )
);

pass("Invalid development identifiers rejected");

const reloaded = JSON.parse(
  JSON.stringify(initialized)
) as GMUniverse;

assert.deepEqual(
  reloaded.playerDevelopment,
  development
);

pass("Development state survives save serialization");

assert.deepEqual(
  initialized.players,
  universe.players
);

assert.deepEqual(
  initialized.teams,
  universe.teams
);

assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log(
  "Development records:",
  development.records.length
);

console.log(
  "ALL 16 PLAYER DEVELOPMENT CHECKS PASSED"
);
