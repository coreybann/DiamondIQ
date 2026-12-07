import {
  processGameHealth,
} from "../../src/lib/play-gm/processGameHealth";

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

const completed = runDailyGameSimulation(
  universe,
  "health-test",
  profiles
).universe;

const game = completed.gameSimulation!.games.find(
  row => row.status === "completed"
)!;

const box = completed.gameSimulation!.boxScores!.find(
  row => row.gameId === game.id
)!;

const result = processGameHealth(
  completed,
  game.id,
  "health-test"
);

const health = result.universe.playerHealth!;

assert.ok(result.playersProcessed > 0);

pass("Completed game workloads processed");

assert.ok(
  health.processedGameIds?.includes(game.id)
);

pass("Processed game ID recorded");

const hitter = box.home.batting.find(
  row => row.plateAppearances > 0
)!;

const hitterFatigue = health.fatigue.find(
  row => row.playerId === hitter.playerId
)!;

assert.equal(
  hitterFatigue.recentPlateAppearances,
  hitter.plateAppearances
);

assert.ok(hitterFatigue.fatigue > 0);

pass("Batting workload transferred from box score");

const pitcher = box.home.pitching.find(
  row => row.battersFaced > 0
)!;

const pitcherFatigue = health.fatigue.find(
  row => row.playerId === pitcher.playerId
)!;

assert.equal(
  pitcherFatigue.recentBattersFaced,
  pitcher.battersFaced
);

assert.equal(
  pitcherFatigue.recentPitchingOuts,
  pitcher.outsRecorded
);

assert.ok(pitcherFatigue.fatigue > 0);

pass("Pitching workload transferred from box score");

const otherPlayer = completed.players.find(
  row =>
    row.organizationId !== game.homeTeamId &&
    row.organizationId !== game.awayTeamId
)!;

assert.equal(
  health.fatigue.find(
    row => row.playerId === otherPlayer.id
  )!.fatigue,
  0
);

pass("Nonparticipating organizations unaffected");

const repeated = processGameHealth(
  result.universe,
  game.id,
  "health-test"
);

assert.equal(
  repeated.universe,
  result.universe
);

assert.equal(repeated.playersProcessed, 0);
assert.equal(repeated.injuriesCreated, 0);

pass("Duplicate game health processing prevented");

assert.deepEqual(
  processGameHealth(
    completed,
    game.id,
    "health-test"
  ),
  result
);

pass("Game injury and fatigue processing reproducible");

assert.throws(() =>
  processGameHealth(
    universe,
    games[0].id,
    "health-test"
  )
);

pass("Uncompleted games rejected");

assert.throws(() =>
  processGameHealth(
    completed,
    "unknown-game",
    "health-test"
  )
);

pass("Unknown games rejected");

assert.throws(() =>
  processGameHealth(
    completed,
    game.id,
    ""
  )
);

pass("Missing franchise seed rejected");

assert.throws(() =>
  processGameHealth(
    {
      ...completed,
      currentDate: "2027-04-10",
    },
    game.id,
    "health-test"
  )
);

pass("Incorrect game processing date rejected");

let league = completed;
let injuries = 0;
let appearances = 0;

const completedGames =
  completed.gameSimulation!.games.filter(
    row => row.status === "completed"
  );

for (const row of completedGames) {
  const round = processGameHealth(
    league,
    row.id,
    "health-test"
  );

  league = round.universe;
  injuries += round.injuriesCreated;
  appearances += round.playersProcessed;
}

assert.equal(
  league.playerHealth!.processedGameIds!.length,
  completedGames.length
);

assert.ok(appearances > 0);

pass("Full league game health processing supported");

assert.equal(
  league.playerHealth!.injuries.length,
  injuries
);

for (const injury of league.playerHealth!.injuries) {
  const player = league.players.find(
    row => row.id === injury.playerId
  )!;

  assert.equal(player.rosterStatus, "injured");
  assert.equal(
    player.organizationId,
    injury.teamIdAtInjury
  );
}

pass("Generated injuries reconcile with player records");

assert.deepEqual(
  league.gameSimulation,
  completed.gameSimulation
);

pass("Completed games and statistics preserved");

assert.deepEqual(
  league.teams,
  completed.teams
);

assert.deepEqual(universe, original);

assert.equal(completed.playerHealth, undefined);

pass("Original universe and roster finances preserved");

console.log("Games processed:", completedGames.length);
console.log("Player appearances processed:", appearances);
console.log("Injuries generated:", injuries);
console.log("ALL 15 GAME HEALTH CHECKS PASSED");
