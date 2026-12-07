import {
  assignAmateurScouting,
  getScoutingResources,
  DEFAULT_DAILY_SCOUTING_CAPACITY,
} from "../../src/lib/play-gm/manageAmateurScouting";

import {
  generateAmateurDraftClass,
} from "../../src/lib/play-gm/generateAmateurDraftClass";

import {
  createSimulatedDraftCalendar,
  synchronizeAmateurDraftCalendar,
} from "../../src/lib/play-gm/amateurDraftCalendar";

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

const seed = "scouting-resources-test";

const initialized = generateAmateurDraftClass(
  synchronizeAmateurDraftCalendar(
    universe,
    createSimulatedDraftCalendar(universe.season)
  ),
  seed
);

const snapshot = structuredClone(initialized);

const prospects =
  initialized.amateurDraft!.prospects;

const teamId = universe.teams[0].id;
const otherTeamId = universe.teams[1].id;

const resources = getScoutingResources(
  initialized,
  teamId
);

assert.equal(DEFAULT_DAILY_SCOUTING_CAPACITY, 20);
assert.equal(resources.dailyCapacity, 20);
assert.equal(resources.observationsUsed, 0);
assert.equal(resources.seasonObservations, 0);

pass("Daily scouting resources initialized");

const first = assignAmateurScouting(
  initialized,
  prospects[0].id,
  teamId,
  seed
);

assert.equal(first.observationAdded, true);
assert.equal(first.observationsRemaining, 19);

assert.equal(
  getScoutingResources(
    first.universe,
    teamId
  ).seasonObservations,
  1
);

pass("Scouting assignment consumes one observation");

const repeated = assignAmateurScouting(
  first.universe,
  prospects[0].id,
  teamId,
  seed
);

assert.equal(repeated.observationAdded, false);
assert.equal(repeated.observationsRemaining, 19);
assert.equal(repeated.universe, first.universe);

pass("Duplicate assignments do not consume resources");

let current = first.universe;

for (let index = 1; index < 20; index++) {
  current = assignAmateurScouting(
    current,
    prospects[index].id,
    teamId,
    seed
  ).universe;
}

assert.equal(
  getScoutingResources(
    current,
    teamId
  ).observationsUsed,
  20
);

pass("Organization daily scouting capacity tracked");

assert.throws(() =>
  assignAmateurScouting(
    current,
    prospects[20].id,
    teamId,
    seed
  )
);

pass("Exhausted scouting capacity blocks new assignments");

const exhaustedRepeat = assignAmateurScouting(
  current,
  prospects[0].id,
  teamId,
  seed
);

assert.equal(
  exhaustedRepeat.observationAdded,
  false
);

assert.equal(
  exhaustedRepeat.observationsRemaining,
  0
);

pass("Existing reports remain accessible at capacity");

const independent = assignAmateurScouting(
  current,
  prospects[0].id,
  otherTeamId,
  seed
);

assert.equal(
  independent.observationsRemaining,
  19
);

assert.equal(
  getScoutingResources(
    independent.universe,
    teamId
  ).observationsUsed,
  20
);

pass("Organizations maintain independent scouting resources");

const nextDay: GMUniverse = {
  ...independent.universe,
  currentDate: "2027-03-26",
};

const refreshed = getScoutingResources(
  nextDay,
  teamId
);

assert.equal(refreshed.observationsUsed, 0);
assert.equal(refreshed.seasonObservations, 20);

pass("Daily scouting resources reset on calendar advancement");

const nextAssignment = assignAmateurScouting(
  nextDay,
  prospects[0].id,
  teamId,
  seed
);

assert.equal(
  nextAssignment.report.observationCount,
  2
);

assert.equal(
  nextAssignment.observationsRemaining,
  19
);

assert.equal(
  getScoutingResources(
    nextAssignment.universe,
    teamId
  ).seasonObservations,
  21
);

pass("Season scouting totals persist across daily resets");

const reloaded = JSON.parse(
  JSON.stringify(nextAssignment.universe)
) as GMUniverse;

assert.deepEqual(
  getScoutingResources(reloaded, teamId),
  getScoutingResources(
    nextAssignment.universe,
    teamId
  )
);

pass("Scouting resources survive save serialization");

const legacy: GMUniverse = {
  ...current,
  amateurDraft: {
    ...current.amateurDraft!,
    scoutingResources: undefined,
  },
};

assert.equal(
  getScoutingResources(
    legacy,
    teamId
  ).observationsUsed,
  20
);

assert.equal(
  getScoutingResources(
    legacy,
    teamId
  ).seasonObservations,
  20
);

pass("Existing scouting reports reconstruct missing resources");

assert.throws(() =>
  getScoutingResources(
    {
      ...nextAssignment.universe,
      currentDate: "2027-03-24",
    },
    teamId
  )
);

pass("Backward scouting resource processing rejected");

assert.throws(() =>
  assignAmateurScouting(
    initialized,
    "missing-prospect",
    teamId,
    seed
  )
);

assert.throws(() =>
  getScoutingResources(initialized, -1)
);

pass("Invalid scouting assignments rejected");

assert.throws(() =>
  assignAmateurScouting(
    {
      ...initialized,
      amateurDraft: {
        ...initialized.amateurDraft!,
        status: "completed",
      },
    },
    prospects[0].id,
    teamId,
    seed
  )
);

pass("Scouting assignments restricted to active phases");

assert.deepEqual(
  nextAssignment.universe.players,
  universe.players
);

assert.deepEqual(
  nextAssignment.universe.teams,
  universe.teams
);

assert.deepEqual(
  nextAssignment.universe.amateurDraft!.prospects,
  initialized.amateurDraft!.prospects
);

assert.deepEqual(
  nextAssignment.universe.transactions,
  universe.transactions
);

assert.deepEqual(initialized, snapshot);
assert.deepEqual(universe, original);

pass("Original talent, ownership and finances preserved");

console.log(
  "Daily scouting capacity:",
  DEFAULT_DAILY_SCOUTING_CAPACITY
);

console.log(
  "Season observations:",
  getScoutingResources(
    nextAssignment.universe,
    teamId
  ).seasonObservations
);

console.log("ALL 15 SCOUTING RESOURCE CHECKS PASSED");
