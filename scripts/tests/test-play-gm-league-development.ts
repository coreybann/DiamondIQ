import {
  runLeagueDevelopment,
  DEVELOPMENT_INTERVAL_DAYS,
} from "../../src/lib/play-gm/runLeagueDevelopment";

import {
  LEAGUE_AVERAGE_RATES,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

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

const leagueProfiles = {
  ...profiles,
  hitting: new Map(profiles.hitting),
  pitching: new Map(profiles.pitching),
};

for (const player of universe.players) {
  const pitcher = ["P", "SP", "RP", "CP"]
    .includes(player.position.toUpperCase());

  const map = pitcher
    ? leagueProfiles.pitching
    : leagueProfiles.hitting;

  map.set(player.id, {
    playerId: player.id,
    sampleSize: 600,
    source: "observed",
    rates: { ...LEAGUE_AVERAGE_RATES },
  });
}

const seed = "league-development-test";

const initialized = runLeagueDevelopment(
  universe,
  leagueProfiles,
  seed
);

assert.equal(
  initialized.summary.ratedPlayers,
  universe.players.length
);

assert.equal(
  initialized.summary.totalPlayers,
  universe.players.length
);

pass("League-wide player talent initialized");

assert.equal(
  initialized.summary.roundCompleted,
  false
);

assert.equal(
  initialized.summary.playersProcessed,
  0
);

pass("Initial talent assignment avoids immediate progression");

assert.equal(
  DEVELOPMENT_INTERVAL_DAYS,
  30
);

pass("Development interval configured");

const early = runLeagueDevelopment(
  {
    ...initialized.universe,
    currentDate: "2027-04-10",
  },
  leagueProfiles,
  seed
);

assert.equal(
  early.summary.roundCompleted,
  false
);

assert.equal(
  early.summary.playersProcessed,
  0
);

pass("Premature development rounds skipped");

const advanced: GMUniverse = {
  ...initialized.universe,
  currentDate: "2027-04-25",
};

const snapshot = structuredClone(advanced);

const round = runLeagueDevelopment(
  advanced,
  leagueProfiles,
  seed
);

assert.equal(
  round.summary.roundCompleted,
  true
);

assert.equal(
  round.summary.playersProcessed,
  universe.players.length
);

pass("Scheduled league-wide development round completed");

assert.equal(
  round.universe.playerDevelopment!.lastProcessedDate,
  advanced.currentDate
);

pass("League development processing date persisted");

assert.equal(
  round.summary.improvedPlayers +
  round.summary.declinedPlayers +
  round.summary.unchangedPlayers,
  round.summary.playersProcessed
);

pass("Development outcomes correctly accounted for");

assert.equal(
  round.summary.eventsCreated,
  round.universe.playerDevelopment!.events.length
);

pass("League development event totals accurate");

assert.ok(
  round.universe.playerDevelopment!.records.every(
    record =>
      record.currentTalent! >= 20 &&
      record.currentTalent! <= 80 &&
      record.potentialTalent! >=
        record.currentTalent! &&
      record.potentialTalent! <= 80
  )
);

pass("League-wide talent ratings remain valid");

const repeated = runLeagueDevelopment(
  round.universe,
  leagueProfiles,
  seed
);

assert.equal(
  repeated.summary.roundCompleted,
  false
);

assert.equal(
  repeated.universe,
  round.universe
);

pass("Duplicate league development rounds prevented");

assert.deepEqual(
  runLeagueDevelopment(
    advanced,
    leagueProfiles,
    seed
  ),
  round
);

pass("League development reproducible");

const newPlayer: GMPlayer = {
  ...universe.players[0],
  id: 990001,
  name: "New Development Prospect",
  age: 19,
  organizationId: null,
  rosterStatus: "free-agent",
  onActiveRoster: false,
  onFortyMan: false,
  prospectProjectionScore: 65,
};

const expanded: GMUniverse = {
  ...round.universe,
  currentDate: "2027-05-25",
  players: [
    ...round.universe.players,
    newPlayer,
  ],
};

const next = runLeagueDevelopment(
  expanded,
  leagueProfiles,
  seed
);

const newRecord =
  next.universe.playerDevelopment!.records.find(
    record => record.playerId === newPlayer.id
  )!;

assert.equal(newRecord.currentTalent, 47);

assert.equal(
  newRecord.lastProcessedDate,
  expanded.currentDate
);

assert.equal(
  next.summary.playersProcessed,
  universe.players.length
);

pass("Newly rated players avoid retroactive development");

const reloaded = JSON.parse(
  JSON.stringify(next.universe)
) as GMUniverse;

assert.deepEqual(
  reloaded.playerDevelopment,
  next.universe.playerDevelopment
);

pass("League development survives save serialization");

assert.throws(() =>
  runLeagueDevelopment(
    {
      ...round.universe,
      currentDate: "2027-01-01",
    },
    leagueProfiles,
    seed
  )
);

assert.throws(() =>
  runLeagueDevelopment(
    universe,
    leagueProfiles,
    ""
  )
);

pass("Invalid league development processing rejected");

assert.deepEqual(
  round.universe.players,
  advanced.players
);

assert.deepEqual(
  round.universe.teams,
  advanced.teams
);

assert.deepEqual(advanced, snapshot);
assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log(
  "Players processed:",
  round.summary.playersProcessed
);

console.log(
  "Improved:",
  round.summary.improvedPlayers
);

console.log(
  "Declined:",
  round.summary.declinedPlayers
);

console.log(
  "Unchanged:",
  round.summary.unchangedPlayers
);

console.log(
  "Development events:",
  round.summary.eventsCreated
);

console.log("ALL 15 LEAGUE DEVELOPMENT CHECKS PASSED");
