import assert from "node:assert/strict";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import {
  createSimulatedStandings,
  accumulateSimulatedStandings,
  calculateTeamStanding,
  rankSimulatedStandings,
} from "../../src/lib/play-gm/accumulateSimulatedStandings";

function pass(label: string) {
  console.log(label + ": PASS");
}

const teamIds = Array.from(
  { length: 30 }, (_, i) => i + 1
);

const empty = createSimulatedStandings(
  2027, teamIds
);

assert.equal(empty.teams.length, 30);
assert.ok(empty.teams.every(
  team => team.wins === 0 && team.losses === 0
));

pass("30-team standings initialized");

function makeGame(
  id: string,
  homeRuns = 5,
  awayRuns = 3
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date: "2027-03-25",
    gameType: "regular-season",
    homeTeamId: 1,
    awayTeamId: 2,
    status: "completed",
    gameNumber: 1,
    scheduledInnings: 9,
    source: "simulated",
    result: {
      homeRuns,
      awayRuns,
      innings: 9,
      winningTeamId: homeRuns > awayRuns ? 1 : 2,
      losingTeamId: homeRuns > awayRuns ? 2 : 1,
      completedDate: "2027-03-25",
    },
  };
}

const game = makeGame("game-1");
const original = structuredClone(empty);

const first = accumulateSimulatedStandings(
  empty, game
);

const home = first.teams[0];
const away = first.teams[1];

assert.equal(home.wins, 1);
assert.equal(away.losses, 1);

pass("Wins and losses recorded");

assert.equal(home.homeWins, 1);
assert.equal(away.awayLosses, 1);

pass("Home and away records correct");

assert.equal(home.runsScored, 5);
assert.equal(home.runsAllowed, 3);
assert.equal(away.runsScored, 3);
assert.equal(away.runsAllowed, 5);

pass("Runs scored and allowed correct");

assert.equal(
  calculateTeamStanding(home).runDifferential,
  2
);

assert.equal(
  calculateTeamStanding(home).winningPercentage,
  1
);

pass("Derived standings statistics correct");

assert.equal(
  accumulateSimulatedStandings(first, game),
  first
);

pass("Duplicate game accounting prevented");

const second = accumulateSimulatedStandings(
  first, makeGame("game-2")
);

assert.equal(second.teams[0].streak, 2);
assert.equal(second.teams[1].streak, -2);

pass("Winning and losing streaks accumulate");

const third = accumulateSimulatedStandings(
  second, makeGame("game-3", 2, 6)
);

assert.equal(third.teams[0].streak, -1);
assert.equal(third.teams[1].streak, 1);
assert.equal(third.teams[0].homeLosses, 1);
assert.equal(third.teams[1].awayWins, 1);

pass("Streaks reset after opposite result");

const ranked = rankSimulatedStandings(
  third, [1, 2]
);

assert.equal(ranked[0].teamId, 1);
assert.equal(ranked[1].gamesBehind, 1);
assert.equal(ranked[0].winningPercentage, 2 / 3);

pass("Standings ranking and games behind correct");

let current = third;

for (let i = 0; i < 20; i++) {
  current = accumulateSimulatedStandings(
    current,
    makeGame(
      "additional-" + i,
      i % 2 === 0 ? 5 : 2,
      3
    )
  );
}

assert.equal(current.teams[0].lastTen.length, 10);

const recent = calculateTeamStanding(
  current.teams[0]
);

assert.equal(recent.lastTenWins, 5);
assert.equal(recent.lastTenLosses, 5);

pass("Last-ten-game records maintained");

for (const gameType of [
  "spring-training", "postseason"
] as const) {
  assert.equal(
    accumulateSimulatedStandings(
      current,
      {
        ...makeGame("excluded-" + gameType),
        gameType,
      }
    ),
    current
  );
}

pass("Non-regular-season games excluded");

assert.throws(() =>
  accumulateSimulatedStandings(
    empty,
    { ...game, status: "scheduled", result: null }
  )
);

assert.throws(() =>
  accumulateSimulatedStandings(
    empty,
    { ...game, season: 2028 }
  )
);

assert.throws(() =>
  accumulateSimulatedStandings(
    empty,
    makeGame("tie", 3, 3)
  )
);

assert.throws(() =>
  accumulateSimulatedStandings(
    empty,
    {
      ...game,
      result: {
        ...game.result!,
        winningTeamId: 2,
      },
    }
  )
);

pass("Invalid standings results rejected");

const wins = current.teams.reduce(
  (sum, team) => sum + team.wins, 0
);

const losses = current.teams.reduce(
  (sum, team) => sum + team.losses, 0
);

assert.equal(wins, losses);
assert.equal(wins, current.processedGameIds.length);

assert.equal(
  current.teams.reduce(
    (sum, team) => sum + team.runsScored, 0
  ),
  current.teams.reduce(
    (sum, team) => sum + team.runsAllowed, 0
  )
);

pass("League-wide standings totals reconcile");

assert.deepEqual(empty, original);

pass("Original standings unchanged");

console.log("ALL 14 SIMULATED STANDINGS CHECKS PASSED");
