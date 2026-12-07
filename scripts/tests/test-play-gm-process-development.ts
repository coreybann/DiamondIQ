import {
  processPlayerDevelopment,
} from "../../src/lib/play-gm/processPlayerDevelopment";

import {
  initializePlayerDevelopment,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

import {
  initializePlayerHealth,
} from "../../src/lib/play-gm/initializePlayerHealth";

import type {
  GMPlayerInjury,
} from "../../src/lib/play-gm/playerHealthTypes";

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

const player = initialized.players.find(
  item =>
    !["P", "SP", "RP", "CP"]
      .includes(item.position.toUpperCase())
)!;

const record =
  initialized.playerDevelopment!.records.find(
    item => item.playerId === player.id
  )!;

record.baselineTalent = 45;
record.currentTalent = 45;
record.potentialTalent = 65;
record.careerPeakTalent = 45;
record.ratingSource = "observed";

const advanced: GMUniverse = {
  ...initialized,
  currentDate: "2027-04-25",
  players: initialized.players.map(
    item =>
      item.id === player.id
        ? { ...item, age: 21 }
        : item
  ),
};

const snapshot = structuredClone(advanced);

const result = processPlayerDevelopment(
  advanced,
  player.id,
  "development-processing-test"
);

assert.equal(result.processed, true);

pass("Individual player development processed");

const updated =
  result.universe.playerDevelopment!.records.find(
    item => item.playerId === player.id
  )!;

assert.equal(
  updated.lastProcessedDate,
  advanced.currentDate
);

pass("Player development processing date persisted");

assert.ok(updated.currentTalent! >= 20);
assert.ok(updated.currentTalent! <= 80);
assert.ok(
  updated.potentialTalent! >= updated.currentTalent!
);

pass("Processed talent ratings remain valid");

assert.equal(
  updated.currentTalent! - 45,
  result.talentChange
);

pass("Development talent change correctly reported");

assert.equal(
  result.universe.playerDevelopment!.events.length,
  result.eventsCreated
);

pass("Development events persisted");

assert.ok(
  updated.careerPeakTalent! >=
  updated.currentTalent!
);

assert.ok(updated.careerPeakTalent! >= 45);

pass("Career peak talent preserved");

const repeated = processPlayerDevelopment(
  result.universe,
  player.id,
  "development-processing-test"
);

assert.equal(repeated.processed, false);
assert.equal(repeated.universe, result.universe);

pass("Same-day development cannot process twice");

const deterministic = processPlayerDevelopment(
  advanced,
  player.id,
  "development-processing-test"
);

assert.deepEqual(deterministic, result);

pass("Seeded development processing reproducible");

const unknown =
  advanced.playerDevelopment!.records.find(
    item => item.currentTalent === null
  )!;

assert.equal(
  processPlayerDevelopment(
    advanced,
    unknown.playerId,
    "development-processing-test"
  ).processed,
  false
);

pass("Unrated players safely skipped");

assert.throws(() =>
  processPlayerDevelopment(
    {
      ...advanced,
      currentDate: "2027-01-01",
    },
    player.id,
    "development-processing-test"
  )
);

pass("Backward development processing rejected");

assert.throws(() =>
  processPlayerDevelopment(
    advanced,
    -1,
    "development-processing-test"
  )
);

assert.throws(() =>
  processPlayerDevelopment(
    advanced,
    player.id,
    ""
  )
);

pass("Invalid processing identifiers rejected");

const withHealth = initializePlayerHealth(
  result.universe
);

const injury: GMPlayerInjury = {
  id: "persistent-development-injury",
  playerId: player.id,
  teamIdAtInjury: player.organizationId!,
  injuryName: "Test ligament injury",
  category: "ligament",
  severity: "severe",
  injuryDate: "2027-03-26",
  estimatedRecoveryDate: "2027-04-25",
  actualRecoveryDate: "2027-04-25",
  status: "recovered",
  source: "simulated",
};

withHealth.playerHealth!.injuries.push(injury);

const recovered = processPlayerDevelopment(
  withHealth,
  player.id,
  "development-processing-test"
);

assert.equal(recovered.processed, true);

const recoveredRecord =
  recovered.universe.playerDevelopment!.records.find(
    item => item.playerId === player.id
  )!;

assert.ok(
  recoveredRecord.processedInjuryIds!
    .includes(injury.id)
);

pass("Recovered injuries evaluated and marked processed");

const duplicateInjury = processPlayerDevelopment(
  recovered.universe,
  player.id,
  "development-processing-test"
);

assert.equal(duplicateInjury.processed, false);

pass("Recovered injuries cannot apply repeated penalties");

const nextDay = processPlayerDevelopment(
  {
    ...recovered.universe,
    currentDate: "2027-04-26",
  },
  player.id,
  "development-processing-test"
);

const nextRecord =
  nextDay.universe.playerDevelopment!.records.find(
    item => item.playerId === player.id
  )!;

assert.equal(
  nextRecord.processedInjuryIds!.filter(
    id => id === injury.id
  ).length,
  1
);

pass("Injury processing protection survives later dates");

const reloaded = JSON.parse(
  JSON.stringify(recovered.universe)
) as GMUniverse;

assert.deepEqual(
  reloaded.playerDevelopment,
  recovered.universe.playerDevelopment
);

pass("Development processing survives save serialization");

assert.deepEqual(
  result.universe.players,
  advanced.players
);

assert.deepEqual(
  result.universe.teams,
  advanced.teams
);

assert.deepEqual(advanced, snapshot);
assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log(
  "Talent before:",
  record.currentTalent
);

console.log(
  "Talent after:",
  updated.currentTalent!.toFixed(3)
);

console.log(
  "Development events:",
  result.eventsCreated
);

console.log("ALL 16 DEVELOPMENT PROCESSING CHECKS PASSED");
