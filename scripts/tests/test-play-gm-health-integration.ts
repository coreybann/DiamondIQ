import {
  runDailyPlayerHealth,
} from "../../src/lib/play-gm/runDailyPlayerHealth";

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

const prepared = runDailyPlayerHealth(
  universe, 1
).universe;

assert.ok(prepared.playerHealth);

pass("Health initialized before game simulation");

const result = runDailyGameSimulation(
  prepared,
  "health-integration",
  profiles,
  true
);

const health = result.universe.playerHealth!;

const completed =
  result.universe.gameSimulation!.games.filter(
    row => row.status === "completed"
  );

assert.equal(completed.length, 15);

pass("Health-enabled league games completed");

assert.equal(
  health.processedGameIds!.length,
  completed.length
);

pass("Every completed game receives health processing");

assert.equal(
  new Set(health.processedGameIds).size,
  completed.length
);

pass("Each game processed exactly once");

assert.ok(
  health.fatigue.some(row => row.fatigue > 0)
);

pass("Simulated games generate player fatigue");

assert.ok(
  health.fatigue.some(
    row => row.recentPlateAppearances > 0
  )
);

pass("Batting workloads automatically accumulated");

assert.ok(
  health.fatigue.some(
    row => row.recentBattersFaced > 0
  )
);

pass("Pitching workloads automatically accumulated");

for (const injury of health.injuries) {
  assert.equal(
    result.universe.players.find(
      row => row.id === injury.playerId
    )!.rosterStatus,
    "injured"
  );
}

pass("Simulated injuries update roster availability");

const repeated = runDailyGameSimulation(
  result.universe,
  "health-integration",
  profiles,
  true
);

assert.deepEqual(
  repeated.universe.playerHealth,
  health
);

pass("Repeated simulation does not duplicate health effects");

const reproducible = runDailyGameSimulation(
  prepared,
  "health-integration",
  profiles,
  true
);

assert.deepEqual(
  reproducible.universe,
  result.universe
);

pass("Integrated health simulation reproducible");

const nextDate = new Date(
  result.universe.currentDate + "T00:00:00Z"
);

nextDate.setUTCDate(
  nextDate.getUTCDate() + 1
);

const nextDay = runDailyPlayerHealth(
  {
    ...result.universe,
    currentDate:
      nextDate.toISOString().slice(0, 10),
  },
  1
);

const fatiguedPlayer = health.fatigue.find(
  row => row.fatigue > 0
)!;

const recoveredPlayer =
  nextDay.universe.playerHealth!.fatigue.find(
    row => row.playerId === fatiguedPlayer.playerId
  )!;

assert.ok(
  recoveredPlayer.fatigue <
  fatiguedPlayer.fatigue
);

pass("Next-day recovery reduces game fatigue");

const legacy = runDailyGameSimulation(
  universe,
  "health-integration",
  profiles
);

assert.equal(
  legacy.universe.playerHealth,
  undefined
);

pass("Existing simulation callers remain compatible");

assert.deepEqual(
  result.universe.teams,
  universe.teams
);

assert.deepEqual(universe, original);

pass("Original universe and roster finances preserved");

console.log("Integrated games:", completed.length);

console.log(
  "Fatigued players:",
  health.fatigue.filter(
    row => row.fatigue > 0
  ).length
);

console.log(
  "Generated injuries:",
  health.injuries.length
);

console.log("ALL 13 HEALTH INTEGRATION CHECKS PASSED");
