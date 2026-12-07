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

import {
  buildGameBoxScore,
} from "../../src/lib/play-gm/buildGameBoxScore";

import {
  createSeasonStatistics,
  accumulateSeasonStatistics,
  calculateSeasonBattingRates,
  calculateSeasonPitchingRates,
} from "../../src/lib/play-gm/accumulateSeasonStatistics";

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
      (_, i) =>
        buildPerformanceProfile(offset + i + 1, null)
    ),
    startingPitcher:
      buildPerformanceProfile(offset + 10, null),
    bullpen: Array.from(
      { length: 7 },
      (_, i) =>
        buildPerformanceProfile(offset + i + 11, null)
    ),
  };
}

const home = makeTeam(1, 100);
const away = makeTeam(2, 200);

const game: GMScheduledGame = {
  id: "season-game-1",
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

const simulated = simulateBaseballGame(
  game, home, away,
  createSimulationRandom("season-test")
);

const completed: GMScheduledGame = {
  ...game,
  status: "completed",
  result: simulated.result,
};

const box = buildGameBoxScore(simulated);

const empty = createSeasonStatistics(2027);
const original = structuredClone(empty);

const first = accumulateSeasonStatistics(
  empty, completed, box
);

assert.equal(first.processedGameIds.length, 1);
assert.equal(first.batting["regular-season"].length, 18);

pass("Season statistics initialized");

assert.deepEqual(empty, original);

pass("Original statistics unchanged");

assert.equal(
  accumulateSeasonStatistics(first, completed, box),
  first
);

pass("Duplicate game accumulation prevented");

const second = accumulateSeasonStatistics(
  first,
  { ...completed, id: "season-game-2" },
  { ...box, gameId: "season-game-2" }
);

for (const row of first.batting["regular-season"]) {
  const updated = second.batting["regular-season"].find(
    player =>
      player.playerId === row.playerId &&
      player.teamId === row.teamId
  );

  assert.ok(updated);
  assert.equal(updated.games, 2);
  assert.equal(updated.hits, row.hits * 2);
  assert.equal(
    updated.plateAppearances,
    row.plateAppearances * 2
  );
}

pass("Cumulative batting statistics correct");

for (const row of first.pitching["regular-season"]) {
  const updated = second.pitching["regular-season"].find(
    player =>
      player.playerId === row.playerId &&
      player.teamId === row.teamId
  );

  assert.ok(updated);
  assert.equal(updated.games, 2);
  assert.equal(updated.outsRecorded, row.outsRecorded * 2);
  assert.equal(updated.strikeouts, row.strikeouts * 2);
}

pass("Cumulative pitching statistics correct");

const spring = accumulateSeasonStatistics(
  second,
  {
    ...completed,
    id: "spring-game",
    gameType: "spring-training",
  },
  { ...box, gameId: "spring-game" }
);

assert.equal(spring.batting["spring-training"].length, 18);

assert.deepEqual(
  spring.batting["regular-season"],
  second.batting["regular-season"]
);

pass("Spring Training statistics isolated");

const postseason = accumulateSeasonStatistics(
  spring,
  {
    ...completed,
    id: "postseason-game",
    gameType: "postseason",
  },
  { ...box, gameId: "postseason-game" }
);

assert.equal(postseason.batting.postseason.length, 18);

pass("Postseason statistics isolated");

const batting = calculateSeasonBattingRates({
  ...box.home.batting[0],
  atBats: 100,
  hits: 30,
  walks: 10,
  hitByPitch: 0,
  totalBases: 50,
});

assert.equal(batting.average, 0.300);
assert.equal(batting.slugging, 0.500);
assert.equal(batting.onBasePercentage, 40 / 110);

assert.ok(
  Math.abs(batting.ops! - (40 / 110 + 0.5)) < 0.000001
);

pass("AVG, OBP, SLG and OPS calculated correctly");

const pitching = calculateSeasonPitchingRates({
  ...box.home.pitching[0],
  outsRecorded: 27,
  walksAllowed: 2,
  hitsAllowed: 7,
  runsAllowed: 3,
  strikeouts: 9,
  homeRunsAllowed: 1,
});

assert.equal(pitching.inningsPitched, "9.0");
assert.equal(pitching.whip, 1);
assert.equal(pitching.runsAllowedPerNine, 3);
assert.equal(pitching.strikeoutsPerNine, 9);

pass("Pitching rate statistics calculated correctly");

assert.equal(
  calculateSeasonPitchingRates({
    ...box.home.pitching[0],
    outsRecorded: 17,
  }).inningsPitched,
  "5.2"
);

pass("Baseball innings notation correct");

assert.throws(() =>
  accumulateSeasonStatistics(empty, game, box)
);

assert.throws(() =>
  accumulateSeasonStatistics(
    empty,
    { ...completed, season: 2028 },
    box
  )
);

assert.throws(() =>
  accumulateSeasonStatistics(
    empty,
    completed,
    { ...box, gameId: "wrong-game" }
  )
);

pass("Invalid game accumulation rejected");

const transferred = accumulateSeasonStatistics(
  first,
  {
    ...completed,
    id: "transfer-test",
    homeTeamId: 3,
  },
  { ...box, gameId: "transfer-test" }
);

const playerId = box.home.batting[0].playerId;

assert.equal(
  transferred.batting["regular-season"].filter(
    row => row.playerId === playerId
  ).length,
  2
);

pass("Separate team statistics preserved after transfers");

console.log("ALL 12 SEASON STATISTICS CHECKS PASSED");
