import {
  evaluateProspectDevelopment,
} from "../../src/lib/play-gm/evaluateProspectDevelopment";

import {
  createPlayerDevelopmentRecord,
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


const prospect: GMPlayer = {
  ...players[0],
  age: 19,
  position: "SS",
  rosterStatus: "minor-league",
  onActiveRoster: false,
  prospectDevelopmentScore: 50,
};

const record = {
  ...createPlayerDevelopmentRecord(
    prospect,
    universe.season
  ),
  baselineTalent: 40,
  currentTalent: 40,
  potentialTalent: 65,
  careerPeakTalent: 40,
};

const originalPlayer = structuredClone(prospect);
const originalRecord = structuredClone(record);

const young = evaluateProspectDevelopment(
  prospect, record, 2
);

assert.equal(young.eligible, true);
assert.ok(young.adjustedChange > 2);

pass("Eligible minor league prospects receive development adjustments");

const older = evaluateProspectDevelopment(
  { ...prospect, age: 25 },
  record,
  2
);

assert.ok(
  young.adjustedChange > older.adjustedChange
);

pass("Younger prospects receive greater development opportunity");

const strong = evaluateProspectDevelopment(
  {
    ...prospect,
    prospectDevelopmentScore: 75,
  },
  record,
  2
);

const weak = evaluateProspectDevelopment(
  {
    ...prospect,
    prospectDevelopmentScore: 25,
  },
  record,
  2
);

assert.ok(
  strong.adjustedChange > young.adjustedChange
);

assert.ok(
  weak.adjustedChange < young.adjustedChange
);

pass("Prospect development scores influence progression");

const missing = evaluateProspectDevelopment(
  {
    ...prospect,
    prospectDevelopmentScore: null,
  },
  record,
  2
);

assert.equal(
  missing.adjustedChange,
  young.adjustedChange
);

pass("Missing development scores receive neutral treatment");

const limited = evaluateProspectDevelopment(
  prospect,
  {
    ...record,
    currentTalent: 64,
  },
  5
);

assert.equal(limited.adjustedChange, 1);

pass("Prospect progression respects potential ceiling");

const regression = evaluateProspectDevelopment(
  prospect, record, -2
);

assert.equal(regression.adjustedChange, -2);

pass("Prospects remain susceptible to regression");

const floor = evaluateProspectDevelopment(
  prospect,
  {
    ...record,
    currentTalent: 21,
  },
  -5
);

assert.equal(floor.adjustedChange, -1);

pass("Prospect regression respects talent floor");

const majorLeaguer = evaluateProspectDevelopment(
  {
    ...prospect,
    rosterStatus: "active",
    onActiveRoster: true,
  },
  record,
  2
);

assert.equal(majorLeaguer.eligible, false);
assert.equal(majorLeaguer.adjustedChange, 2);

pass("Major league players avoid minor league bonuses");

const veteran = evaluateProspectDevelopment(
  { ...prospect, age: 30 },
  record,
  2
);

assert.equal(veteran.eligible, false);

pass("Older minor league players excluded from prospect bonuses");

const freeAgent = evaluateProspectDevelopment(
  {
    ...prospect,
    organizationId: null,
    rosterStatus: "free-agent",
  },
  record,
  2
);

assert.equal(freeAgent.eligible, false);

pass("Unassigned players excluded from organization development bonuses");

const unknown = evaluateProspectDevelopment(
  prospect,
  {
    ...record,
    currentTalent: null,
    potentialTalent: null,
  },
  2
);

assert.equal(unknown.eligible, false);

pass("Unrated prospects remain unsupported by talent adjustments");

const pitcher = {
  ...prospect,
  position: "SP",
};

const pitchingRecord = {
  ...record,
  role: "pitcher" as const,
};

assert.equal(
  evaluateProspectDevelopment(
    pitcher, pitchingRecord, 2
  ).eligible,
  true
);

pass("Pitching prospects supported");

assert.throws(() =>
  evaluateProspectDevelopment(
    prospect,
    { ...record, playerId: -1 },
    2
  )
);

assert.throws(() =>
  evaluateProspectDevelopment(
    prospect, record, NaN
  )
);

assert.throws(() =>
  evaluateProspectDevelopment(
    prospect,
    { ...record, potentialTalent: 30 },
    2
  )
);

pass("Invalid prospect development inputs rejected");

assert.deepEqual(
  evaluateProspectDevelopment(
    prospect, record, 2
  ),
  young
);

assert.deepEqual(prospect, originalPlayer);
assert.deepEqual(record, originalRecord);

pass("Prospect development reproducible and nonmutating");

console.log(
  "Base development change: 2.00"
);

console.log(
  "Young prospect:",
  young.adjustedChange.toFixed(2)
);

console.log(
  "Older prospect:",
  older.adjustedChange.toFixed(2)
);

console.log(
  "High development prospect:",
  strong.adjustedChange.toFixed(2)
);

console.log(
  "Low development prospect:",
  weak.adjustedChange.toFixed(2)
);

console.log("ALL 14 PROSPECT DEVELOPMENT CHECKS PASSED");
