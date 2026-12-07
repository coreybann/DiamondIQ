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


import {
  evaluateContractExtensionEligibility,
} from "../../src/lib/play-gm/evaluateContractExtensionEligibility";

const extensionWorld = structuredClone(universe);
const extensionPlayer = extensionWorld.players[0];
const extensionPlayerId = extensionPlayer.id;
const extensionTeamId = extensionPlayer.organizationId!;

extensionPlayer.onFortyMan = true;
extensionPlayer.onActiveRoster = true;
extensionPlayer.rosterStatus = "active";


import {
  evaluateContractExtensionValue,
} from "../../src/lib/play-gm/evaluateContractExtensionValue";

const valueWorld = structuredClone(extensionWorld);

valueWorld.players[0].age = 26;
valueWorld.players[0].salaryMillions = 5;
delete valueWorld.players[0].contractTerms;

const valueSnapshot = structuredClone(valueWorld);

const valuation = evaluateContractExtensionValue(
  valueWorld,
  extensionPlayerId,
  4
);

assert.equal(valuation.playerId, extensionPlayerId);
pass("Valuation assigned to correct player");

assert.equal(valuation.recommendedYears, 6);
pass("Prime-age player receives long-term valuation");

assert.ok(
  valuation.recommendedAnnualSalaryMillions >= 5
);
pass("Current salary considered in valuation");

assert.equal(
  valuation.recommendedTotalMillions,
  Number((
    valuation.recommendedAnnualSalaryMillions *
    valuation.recommendedYears
  ).toFixed(3))
);
pass("Total contract value calculated correctly");

const elite = evaluateContractExtensionValue(
  valueWorld,
  extensionPlayerId,
  7
);

assert.ok(
  elite.recommendedAnnualSalaryMillions >
  valuation.recommendedAnnualSalaryMillions
);
pass("Higher projected WAR increases contract demand");

const replacement = evaluateContractExtensionValue(
  valueWorld,
  extensionPlayerId,
  0
);

assert.ok(replacement.recommendedYears <= 2);
pass("Replacement-level player receives shorter valuation");

const veteranWorld = structuredClone(valueWorld);
veteranWorld.players[0].age = 36;

const veteran = evaluateContractExtensionValue(
  veteranWorld,
  extensionPlayerId,
  4
);

assert.equal(veteran.recommendedYears, 2);
pass("Older player receives shorter contract valuation");

assert.ok(
  veteran.recommendedAnnualSalaryMillions <
  valuation.recommendedAnnualSalaryMillions
);
pass("Aging risk reduces estimated annual value");

const unknown = evaluateContractExtensionValue(
  valueWorld,
  extensionPlayerId,
  null
);

assert.equal(unknown.confidence, "low");
pass("Missing WAR produces low-confidence valuation");

assert.equal(
  unknown.recommendedAnnualSalaryMillions,
  5
);
pass("Missing WAR falls back to current salary");

assert.ok(unknown.recommendedYears <= 2);
pass("Missing projections limit contract duration");

const minimumWorld = structuredClone(valueWorld);
minimumWorld.players[0].salaryMillions = null;

const minimum = evaluateContractExtensionValue(
  minimumWorld,
  extensionPlayerId,
  -2
);

assert.ok(
  minimum.recommendedAnnualSalaryMillions >= 0.8
);
pass("Negative WAR cannot produce below-minimum salary");

assert.ok(
  valuation.minimumAnnualSalaryMillions <=
  valuation.recommendedAnnualSalaryMillions
);
pass("Negotiation floor remains below target demand");

assert.throws(() =>
  evaluateContractExtensionValue(
    valueWorld, -1, 4
  )
);
pass("Unknown player rejected");

assert.throws(() =>
  evaluateContractExtensionValue(
    valueWorld, extensionPlayerId, NaN
  )
);
pass("Invalid WAR rejected");

assert.throws(() =>
  evaluateContractExtensionValue(
    valueWorld, extensionPlayerId, 4, 0
  )
);
pass("Invalid minimum salary rejected");

assert.deepEqual(
  evaluateContractExtensionValue(
    valueWorld, extensionPlayerId, 4
  ),
  valuation
);
pass("Valuation model is deterministic");

assert.deepEqual(valueWorld, valueSnapshot);
pass("Original universe remains unchanged");

console.log();
console.log("CONTRACT EXTENSION VALUATION: PASS");
