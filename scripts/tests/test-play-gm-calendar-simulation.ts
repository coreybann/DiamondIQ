import {
  integrateFranchiseGameSimulation,
} from "../../src/lib/play-gm/integrateFranchiseGameSimulation";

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

const inputs = {
  franchiseSeed: "calendar-integration",
  profiles,
};

const first = integrateFranchiseGameSimulation(
  universe,
  inputs
);

assert.equal(first.summary.completedGames, 15);

pass("Calendar simulation completes scheduled league games");

assert.equal(
  first.universe.gameSimulation?.boxScores?.length,
  15
);

pass("Calendar results retain box scores");

assert.equal(
  first.universe.gameSimulation?.seasonStatistics
    ?.processedGameIds.length,
  15
);

pass("Calendar results retain player statistics");

assert.equal(
  first.universe.gameSimulation?.simulatedStandings
    ?.processedGameIds.length,
  15
);

pass("Calendar results retain standings");

const restored = JSON.parse(
  JSON.stringify(first.universe)
) as GMUniverse;

assert.deepEqual(restored, first.universe);

pass("Simulation state survives serialization");

const repeated = integrateFranchiseGameSimulation(
  restored,
  inputs
);

assert.equal(repeated.summary.completedGames, 0);

pass("Reloaded franchise prevents duplicate games");

const next = integrateFranchiseGameSimulation(
  {
    ...restored,
    currentDate: "2027-03-26",
  },
  inputs
);

assert.equal(next.summary.completedGames, 1);

assert.equal(
  next.universe.gameSimulation?.boxScores?.length,
  16
);

pass("Reloaded franchise continues simulation");

const offDay = integrateFranchiseGameSimulation(
  {
    ...next.universe,
    currentDate: "2027-03-27",
  },
  { franchiseSeed: "calendar-integration" }
);

assert.equal(offDay.summary.completedGames, 0);

pass("Off-days require no performance data");

assert.throws(() =>
  integrateFranchiseGameSimulation(
    universe,
    { franchiseSeed: "calendar-integration" }
  )
);

pass("Missing game performance data rejected");

assert.throws(() =>
  integrateFranchiseGameSimulation(
    {
      ...universe,
      currentDate: "2027-03-26",
    },
    inputs
  )
);

pass("Calendar cannot skip unresolved games");

assert.deepEqual(universe, original);

pass("Original franchise remains unchanged");

console.log("ALL 11 CALENDAR SIMULATION CHECKS PASSED");
