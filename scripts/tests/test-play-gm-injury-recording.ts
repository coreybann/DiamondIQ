import {
  recordPlayerInjury,
  getActivePlayerInjury,
  isPlayerMedicallyAvailable,
} from "../../src/lib/play-gm/recordPlayerInjury";

import {
  generatePlayerInjury,
} from "../../src/lib/play-gm/generatePlayerInjury";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

import {
  buildSimulationGameTeam,
} from "../../src/lib/play-gm/buildSimulationGameTeam";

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

const player = players[0];

const injury = generatePlayerInjury(
  player,
  createPlayerFatigue(player.id),
  { plateAppearances: 4, battersFaced: 0 },
  universe.currentDate,
  () => 0
);

assert.ok(injury);

assert.equal(
  isPlayerMedicallyAvailable(universe, player.id),
  true
);

pass("Healthy player available");

const updated = recordPlayerInjury(
  universe, injury
);

assert.equal(
  updated.playerHealth?.injuries.length,
  1
);

assert.deepEqual(
  getActivePlayerInjury(updated, player.id),
  injury
);

pass("Injury recorded in franchise health state");

const injured = updated.players.find(
  row => row.id === player.id
)!;

assert.equal(injured.rosterStatus, "injured");

assert.equal(
  isPlayerMedicallyAvailable(updated, player.id),
  false
);

pass("Injured player becomes medically unavailable");

assert.equal(
  injured.organizationId,
  player.organizationId
);

assert.deepEqual(updated.teams, universe.teams);

pass("Organizational ownership preserved");

assert.equal(
  injured.salaryMillions,
  player.salaryMillions
);

assert.equal(
  injured.contractStatus,
  player.contractStatus
);

pass("Contract and payroll obligations preserved");

assert.equal(
  injured.onFortyMan,
  player.onFortyMan
);

assert.equal(
  injured.onActiveRoster,
  player.onActiveRoster
);

assert.equal(
  updated.playerHealth?.injuredListRecords.length,
  0
);

pass("Medical injury does not automatically create roster vacancy");

const lineup = buildSimulationGameTeam(
  updated,
  games[0],
  1,
  profiles
);

assert.ok(!lineup.lineup.some(
  row => row.playerId === player.id
));

pass("Injured player excluded from game lineup");

assert.throws(() =>
  recordPlayerInjury(updated, injury)
);

pass("Duplicate injury recording rejected");

assert.throws(() =>
  recordPlayerInjury(universe, {
    ...injury,
    teamIdAtInjury: 2,
  })
);

pass("Incorrect injury organization rejected");

assert.throws(() =>
  recordPlayerInjury(universe, {
    ...injury,
    playerId: 999999999,
  })
);

pass("Unknown injured player rejected");

assert.throws(() =>
  recordPlayerInjury(universe, {
    ...injury,
    injuryDate: "2027-03-26",
  })
);

pass("Future injury recording rejected");

assert.throws(() =>
  recordPlayerInjury(universe, {
    ...injury,
    estimatedRecoveryDate: injury.injuryDate,
  })
);

pass("Invalid recovery timeline rejected");

assert.throws(() =>
  recordPlayerInjury(universe, {
    ...injury,
    status: "recovered",
  })
);

pass("Resolved injury cannot be recorded as new");

assert.equal(
  isPlayerMedicallyAvailable(updated, players[1].id),
  true
);

assert.equal(
  isPlayerMedicallyAvailable(updated, 999999999),
  false
);

pass("Other player availability remains accurate");

assert.deepEqual(universe, original);

assert.deepEqual(
  updated.transactions,
  universe.transactions
);

pass("Original universe and transactions unchanged");

console.log("ALL 15 INJURY RECORDING CHECKS PASSED");
