import assert from "node:assert/strict";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import {
  simulateBaseballGame,
  type GMGameTeamInput,
} from "../../src/lib/play-gm/simulateBaseballGame";

import {
  buildPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

function pass(label: string) {
  console.log(label + ": PASS");
}

function makeTeam(
  teamId: number,
  offset: number
): GMGameTeamInput {
  return {
    teamId,
    lineup: Array.from(
      { length: 9 },
      (_, index) =>
        buildPerformanceProfile(offset + index + 1, null)
    ),
    startingPitcher:
      buildPerformanceProfile(offset + 10, null),
    bullpen: Array.from(
      { length: 7 },
      (_, index) =>
        buildPerformanceProfile(offset + index + 11, null)
    ),
  };
}

const home = makeTeam(1, 100);
const away = makeTeam(2, 200);

const game: GMScheduledGame = {
  id: "test-game",
  season: 2027,
  date: "2027-03-25",
  gameType: "regular-season",
  homeTeamId: 1,
  awayTeamId: 2,
  status: "scheduled",
  gameNumber: 1,
  scheduledInnings: 9,
  source: "simulated",
  result: null,
};

const original = structuredClone({
  game, home, away,
});

const first = simulateBaseballGame(
  game, home, away,
  createSimulationRandom("full-game")
);

const second = simulateBaseballGame(
  game, home, away,
  createSimulationRandom("full-game")
);

assert.deepEqual(first, second);

pass("Full-game results reproducible");

assert.ok(first.result.innings >= 9);
assert.notEqual(
  first.result.homeRuns,
  first.result.awayRuns
);

pass("Regular-season game produces winner");

assert.equal(
  first.result.winningTeamId,
  first.result.homeRuns > first.result.awayRuns
    ? home.teamId
    : away.teamId
);

pass("Winning organization correctly identified");

assert.equal(
  first.result.homeRuns,
  first.innings.reduce(
    (sum, inning) => sum + (inning.bottom?.runs ?? 0),
    0
  )
);

assert.equal(
  first.result.awayRuns,
  first.innings.reduce(
    (sum, inning) => sum + inning.top.runs,
    0
  )
);

pass("Final score matches inning totals");

assert.equal(
  first.innings[0].top.events[0].pitcherId,
  home.startingPitcher.playerId
);

assert.equal(
  first.innings[5].top.events[0].pitcherId,
  home.bullpen[0].playerId
);

pass("Starting pitcher and bullpen progression correct");

const spring = simulateBaseballGame(
  {
    ...game,
    gameType: "spring-training",
  },
  home,
  away,
  () => 0
);

assert.equal(spring.result.innings, 9);
assert.equal(spring.result.homeRuns, 0);
assert.equal(spring.result.awayRuns, 0);
assert.equal(spring.result.winningTeamId, null);

pass("Spring Training tie supported");

let totalRuns = 0;
let homeWins = 0;
let extraInningGames = 0;
let walkOffs = 0;
let skippedBottoms = 0;

for (let i = 0; i < 1000; i++) {
  const result = simulateBaseballGame(
    game,
    home,
    away,
    createSimulationRandom("game-" + i)
  );

  assert.notEqual(
    result.result.homeRuns,
    result.result.awayRuns
  );

  assert.equal(
    result.result.homeRuns,
    result.innings.reduce(
      (sum, inning) => sum + (inning.bottom?.runs ?? 0),
      0
    )
  );

  assert.equal(
    result.result.awayRuns,
    result.innings.reduce(
      (sum, inning) => sum + inning.top.runs,
      0
    )
  );

  totalRuns +=
    result.result.homeRuns + result.result.awayRuns;

  if (result.result.winningTeamId === home.teamId) {
    homeWins++;
  }

  if (result.result.innings > 9) {
    extraInningGames++;

    assert.notEqual(
      result.innings[9].top.events[0].basesBefore[1],
      null
    );
  }

  const last = result.innings.at(-1);

  if (last?.bottom?.walkOff) {
    walkOffs++;

    assert.equal(
      result.result.winningTeamId,
      home.teamId
    );
  }

  if (last?.bottom === null) {
    skippedBottoms++;

    assert.equal(
      result.result.winningTeamId,
      home.teamId
    );
  }
}

assert.ok(extraInningGames > 0);
assert.ok(walkOffs > 0);
assert.ok(skippedBottoms > 0);

pass("Extra innings and automatic runners verified");
pass("Walk-off victories verified");
pass("Unnecessary bottom innings skipped");
pass("1,000 games maintain scoring consistency");

console.log(
  "Average combined runs:",
  (totalRuns / 1000).toFixed(2)
);

console.log(
  "Home winning percentage:",
  (homeWins / 10).toFixed(1) + "%"
);

console.log("Extra-inning games:", extraInningGames);
console.log("Walk-off victories:", walkOffs);

assert.throws(() =>
  simulateBaseballGame(
    { ...game, status: "completed" },
    home, away,
    createSimulationRandom("invalid")
  )
);

assert.throws(() =>
  simulateBaseballGame(
    game, away, home,
    createSimulationRandom("invalid")
  )
);

assert.throws(() =>
  simulateBaseballGame(
    game,
    { ...home, lineup: home.lineup.slice(0, 8) },
    away,
    createSimulationRandom("invalid")
  )
);

pass("Invalid game inputs rejected");

assert.deepEqual(
  { game, home, away },
  original
);

pass("Original game and roster inputs unchanged");

console.log("ALL 12 FULL-GAME SIMULATION CHECKS PASSED");
