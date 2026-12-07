import {
  initializeAmateurDraft,
} from "../../src/lib/play-gm/initializeAmateurDraft";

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
  initializeAmateurDraft(universe);

const draft = initialized.amateurDraft!;

assert.ok(draft);

pass("Amateur draft state initialized");

assert.equal(draft.modelVersion, 1);
assert.equal(draft.season, universe.season);

pass("Draft model version and season recorded");

assert.equal(
  draft.initializedDate,
  universe.currentDate
);

assert.equal(draft.status, "scheduled");

pass("Draft initialization date and status recorded");

assert.equal(draft.draftStartDate, null);
assert.equal(draft.draftEndDate, null);
assert.equal(draft.signingDeadline, null);

pass("Unknown draft dates remain unassigned");

assert.deepEqual(draft.prospects, []);
assert.deepEqual(draft.scoutingReports, []);

pass("Amateur prospect and scouting records initialized");

assert.deepEqual(draft.picks, []);
assert.deepEqual(draft.signings, []);

pass("Draft selection and signing records initialized");

assert.equal(draft.bonusPools.length, 30);

assert.equal(
  new Set(
    draft.bonusPools.map(pool => pool.teamId)
  ).size,
  30
);

pass("All 30 organizations receive bonus pool records");

assert.ok(
  draft.bonusPools.every(pool =>
    pool.allocatedMillions === null &&
    pool.committedMillions === 0 &&
    pool.spentMillions === 0
  )
);

pass("Unknown bonus allocations are not fabricated");

assert.equal(
  initializeAmateurDraft(initialized),
  initialized
);

pass("Existing draft state preserved");

assert.throws(() =>
  initializeAmateurDraft({
    ...universe,
    teams: universe.teams.slice(0, 29),
  })
);

assert.throws(() =>
  initializeAmateurDraft({
    ...universe,
    teams: [
      ...universe.teams.slice(0, 29),
      universe.teams[0],
    ],
  })
);

pass("Invalid league organizations rejected");

assert.throws(() =>
  initializeAmateurDraft({
    ...universe,
    season: 1964,
  })
);

assert.throws(() =>
  initializeAmateurDraft({
    ...universe,
    currentDate: "2027-02-30",
  })
);

pass("Invalid draft season and date rejected");

assert.throws(() =>
  initializeAmateurDraft({
    ...initialized,
    season: universe.season + 1,
  })
);

pass("Previous draft protected from accidental rollover");

const reloaded = JSON.parse(
  JSON.stringify(initialized)
) as GMUniverse;

assert.deepEqual(
  reloaded.amateurDraft,
  draft
);

pass("Draft state survives save serialization");

assert.deepEqual(
  initialized.players,
  universe.players
);

assert.deepEqual(
  initialized.teams,
  universe.teams
);

assert.deepEqual(
  initialized.transactions,
  universe.transactions
);

assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log(
  "Draft organizations:",
  draft.bonusPools.length
);

console.log("ALL 14 AMATEUR DRAFT FOUNDATION CHECKS PASSED");
