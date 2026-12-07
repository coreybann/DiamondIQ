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


const days = 162;
const seed = "full-season-validation";

function dateAt(offset: number): string {
  const date = new Date("2027-03-25T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset + Math.floor(offset / 6));
  return date.toISOString().slice(0, 10);
}

const schedule: GMScheduledGame[] = [];

for (let day = 0; day < days; day++) {
  const rotation = Array.from(
    { length: 29 },
    (_, index) => ((index + day) % 29) + 2
  );

  const pairings = [1, ...rotation];

  for (let index = 0; index < 15; index++) {
    const first = pairings[index];
    const second = pairings[29 - index];

    schedule.push(
      makeGame(
        "continuous-" + day + "-" + index,
        day % 2 === 0 ? first : second,
        day % 2 === 0 ? second : first,
        dateAt(day)
      )
    );
  }
}

const startingUniverse: GMUniverse = {
  ...structuredClone(universe),
  gameSimulation: {
    ...structuredClone(universe.gameSimulation!),
    games: schedule,
    lastSimulatedDate: null,
  },
};

const snapshot = structuredClone(startingUniverse);

let current = startingUniverse;
let completed = 0;
let totalRuns = 0;

const startedAt = Date.now();

for (let day = 0; day < days; day++) {
  const date = dateAt(day);

  if (day > 0 && day % 6 === 0) {
    const restDate = new Date(date + "T00:00:00Z");
    restDate.setUTCDate(restDate.getUTCDate() - 1);

    const rest = runDailyGameSimulation(
      {
        ...current,
        currentDate: restDate.toISOString().slice(0, 10),
      },
      seed,
      profiles
    );

    assert.equal(rest.summary.completedGames, 0);
    assert.equal(
      rest.universe.gameSimulation!.boxScores!.length,
      completed
    );

    current = rest.universe;
  }


  const result = runDailyGameSimulation(
    {
      ...current,
      currentDate: date,
    },
    seed,
    profiles
  );

  assert.equal(
    result.summary.completedGames,
    15,
    "Incomplete simulation on " + date
  );

  current = result.universe;
  completed += result.summary.completedGames;
  totalRuns += result.summary.totalRuns;

  const state = current.gameSimulation!;

  assert.equal(state.boxScores?.length, completed);

  assert.equal(
    state.seasonStatistics?.processedGameIds.length,
    completed
  );

  assert.equal(
    state.simulatedStandings!.teams.reduce(
      (sum, team) => sum + team.wins, 0
    ),
    completed
  );

  assert.equal(
    state.simulatedStandings!.teams.reduce(
      (sum, team) => sum + team.losses, 0
    ),
    completed
  );

  assert.ok(
    state.simulatedStandings!.teams.every(
      team => team.wins + team.losses === day + 1
    )
  );

  if ((day + 1) % 27 === 0) {
    console.log(
      "Day " + (day + 1) + "/" + days +
      " | Games: " + completed +
      " | Date: " + date +
      " | PASS"
    );
  }
}

const finalState = current.gameSimulation!;

assert.equal(completed, 2430);
pass("All 2430 scheduled games completed");

assert.equal(
  finalState.games.filter(
    game => game.status === "completed"
  ).length,
  2430
);
pass("No unresolved scheduled games");

assert.equal(
  new Set(finalState.boxScores!.map(box => box.gameId)).size,
  2430
);
pass("All box score identities unique");

assert.equal(
  new Set(
    finalState.seasonStatistics!.processedGameIds
  ).size,
  2430
);
pass("No duplicate statistical processing");

assert.equal(
  finalState.simulatedStandings!.teams.reduce(
    (sum, team) => sum + team.runsScored, 0
  ),
  totalRuns
);
pass("Cumulative scoring totals reconcile");

assert.equal(
  finalState.simulatedStandings!.teams.reduce(
    (sum, team) => sum + team.runsAllowed, 0
  ),
  totalRuns
);
pass("Runs allowed reconcile with league scoring");

assert.equal(
  finalState.simulatedStandings!.teams.length,
  30
);
pass("All 30 organizations represented");

const repeated = runDailyGameSimulation(
  current,
  seed,
  profiles
);

assert.equal(repeated.summary.completedGames, 0);
assert.equal(repeated.universe, current);
pass("Completed date cannot duplicate results");

assert.deepEqual(current.players, snapshot.players);
assert.deepEqual(current.teams, snapshot.teams);
assert.deepEqual(current.transactions, snapshot.transactions);
pass("Roster ownership and financial records preserved");

assert.deepEqual(startingUniverse, snapshot);
pass("Original universe unchanged");


assert.ok(
  finalState.simulatedStandings!.teams.every(
    team => team.wins + team.losses === 162
  )
);
pass("Every MLB team completed 162 games");

const appearances = new Map<number, number>();

for (const game of finalState.games) {
  assert.equal(game.status, "completed");
  assert.ok(game.result);

  for (const teamId of [
    game.homeTeamId,
    game.awayTeamId,
  ]) {
    appearances.set(
      teamId,
      (appearances.get(teamId) ?? 0) + 1
    );
  }
}

assert.equal(appearances.size, 30);

assert.ok(
  [...appearances.values()].every(
    count => count === 162
  )
);
pass("League schedule balances across all organizations");

const batting =
  finalState.seasonStatistics!.batting["regular-season"];

const pitching =
  finalState.seasonStatistics!.pitching["regular-season"];

assert.ok(batting.length > 0);
assert.ok(pitching.length > 0);

for (const record of [...batting, ...pitching]) {
  for (const value of Object.values(record)) {
    if (typeof value === "number") {
      assert.ok(Number.isFinite(value));
      assert.ok(value >= 0);
    }
  }
}

pass("Season statistics contain valid numerical values");

console.log("Batting records:", batting.length);
console.log("Pitching records:", pitching.length);
console.log("League off-days tested: 26");
console.log("Final date:", current.currentDate);

const serialized = JSON.stringify(current);
assert.deepEqual(JSON.parse(serialized), current);
pass("Continuous simulation save serialization");

console.log("\n--- FULL REGULAR SEASON RESULTS ---");
console.log("Days simulated:", days);
console.log("Games completed:", completed);
console.log("Total runs:", totalRuns);
console.log(
  "Runs per game:",
  (totalRuns / completed).toFixed(2)
);
console.log(
  "Universe size:",
  (Buffer.byteLength(serialized) / 1024 / 1024)
    .toFixed(2) + " MB"
);
console.log(
  "Duration:",
  ((Date.now() - startedAt) / 1000).toFixed(2) +
    " seconds"
);
console.log("FULL REGULAR SEASON SIMULATION: PASS");
