import {
  evaluateHitterDevelopment,
} from "../../src/lib/play-gm/evaluateHitterDevelopment";

import {
  evaluatePitcherDevelopment,
} from "../../src/lib/play-gm/evaluatePitcherDevelopment";

import {
  createPlayerDevelopmentRecord,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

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


const pitcher = players.find(
  player =>
    ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase())
)!;

assert.ok(pitcher);

const young = {
  ...pitcher,
  age: 21,
};

const record = {
  ...createPlayerDevelopmentRecord(
    young,
    universe.season
  ),
  baselineTalent: 45,
  currentTalent: 45,
  potentialTalent: 65,
  careerPeakTalent: 45,
};

const originalPlayer = structuredClone(young);
const originalRecord = structuredClone(record);

const progression = evaluatePitcherDevelopment(
  young, record, 365, () => 0.5
)!;

assert.ok(progression.updatedTalent > 45);

pass("Young pitchers receive expected progression");

const veteran = evaluatePitcherDevelopment(
  { ...young, age: 37 },
  record,
  365,
  () => 0.5
)!;

assert.ok(veteran.updatedTalent < 45);

pass("Veteran pitchers receive expected decline");

const prime = evaluatePitcherDevelopment(
  { ...young, age: 29 },
  record,
  365,
  () => 0.5
)!;

assert.equal(prime.updatedTalent, 45);

pass("Prime-age pitcher remains stable without variability");

const positive = evaluatePitcherDevelopment(
  young, record, 365, () => 0.95
)!;

const negative = evaluatePitcherDevelopment(
  young, record, 365, () => 0.05
)!;

assert.ok(
  positive.updatedTalent >
  progression.updatedTalent
);

assert.ok(
  negative.updatedTalent <
  progression.updatedTalent
);

pass("Individual development variability supported");

const limited = evaluatePitcherDevelopment(
  young,
  {
    ...record,
    potentialTalent: 46,
  },
  365,
  () => 0.5
)!;

assert.ok(
  limited.expectedChange <
  progression.expectedChange
);

pass("Development slows near player potential");

const capped = evaluatePitcherDevelopment(
  young,
  {
    ...record,
    currentTalent: 64.9,
    potentialTalent: 65,
  },
  365,
  () => 0.99
)!;

assert.ok(capped.updatedTalent <= 65);

pass("Progression respects estimated potential");

const floor = evaluatePitcherDevelopment(
  { ...young, age: 45 },
  {
    ...record,
    currentTalent: 21,
  },
  365,
  () => 0
)!;

assert.equal(floor.updatedTalent, 20);

pass("Regression respects minimum talent rating");

const monthly = evaluatePitcherDevelopment(
  young, record, 30, () => 0.5
)!;

assert.ok(monthly.actualChange > 0);

assert.ok(
  monthly.actualChange <
  progression.actualChange
);

pass("Progression scales with elapsed time");

const zero = evaluatePitcherDevelopment(
  young, record, 0, () => {
    throw new Error("Unexpected random draw.");
  }
)!;

assert.equal(zero.actualChange, 0);

pass("Zero elapsed days produce no development");

const unknownAge = evaluatePitcherDevelopment(
  { ...young, age: null },
  record,
  365,
  () => 0.99
)!;

assert.equal(unknownAge.actualChange, 0);

pass("Unknown ages avoid unsupported progression");

assert.equal(
  evaluatePitcherDevelopment(
    young,
    {
      ...record,
      currentTalent: null,
    },
    365,
    () => 0.5
  ),
  null
);

pass("Unrated players remain unrated");

assert.throws(() =>
  evaluatePitcherDevelopment(
    young,
    {
      ...record,
      playerId: -1,
    },
    365,
    () => 0.5
  )
);

assert.throws(() =>
  evaluatePitcherDevelopment(
    young,
    {
      ...record,
      role: "hitter",
    },
    365,
    () => 0.5
  )
);

pass("Invalid player identity and role rejected");

assert.throws(() =>
  evaluatePitcherDevelopment(
    young,
    {
      ...record,
      currentTalent: 90,
    },
    365,
    () => 0.5
  )
);

assert.throws(() =>
  evaluatePitcherDevelopment(
    young, record, -1, () => 0.5
  )
);

assert.throws(() =>
  evaluatePitcherDevelopment(
    young, record, 365, () => 1
  )
);

pass("Invalid development inputs rejected");

const first = evaluatePitcherDevelopment(
  young,
  record,
  30,
  createSimulationRandom("pitcher-development")
);

const second = evaluatePitcherDevelopment(
  young,
  record,
  30,
  createSimulationRandom("pitcher-development")
);

assert.deepEqual(first, second);

pass("Seeded pitcher development reproducible");

assert.deepEqual(young, originalPlayer);
assert.deepEqual(record, originalRecord);

pass("Original player and development record preserved");

console.log(
  "Young pitcher annual change:",
  progression.actualChange.toFixed(2)
);

console.log(
  "Veteran pitcher annual change:",
  veteran.actualChange.toFixed(2)
);

console.log(
  "Positive development outcome:",
  positive.actualChange.toFixed(2)
);

console.log(
  "Negative development outcome:",
  negative.actualChange.toFixed(2)
);


const comparableHitter = {
  ...young,
  position: "SS",
};

const comparableHitterRecord = {
  ...record,
  role: "hitter" as const,
};

const hitterOutcome = evaluateHitterDevelopment(
  comparableHitter,
  comparableHitterRecord,
  365,
  () => 0.95
)!;

assert.ok(
  positive.variabilityChange >
  hitterOutcome.variabilityChange
);

pass("Pitcher development has distinct volatility");

assert.notEqual(
  positive.expectedChange,
  hitterOutcome.expectedChange
);

pass("Pitcher-specific aging expectations applied");

console.log("ALL 17 PITCHER DEVELOPMENT CHECKS PASSED");
