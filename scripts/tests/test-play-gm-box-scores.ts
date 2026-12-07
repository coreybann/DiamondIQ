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
  id: "box-score-test",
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

function sum<T>(
  rows: T[],
  selector: (row: T) => number
): number {
  return rows.reduce(
    (total, row) => total + selector(row),
    0
  );
}

for (let i = 0; i < 500; i++) {
  const simulated = simulateBaseballGame(
    game,
    home,
    away,
    createSimulationRandom("box-score-" + i)
  );

  const original = structuredClone(simulated);

  const box = buildGameBoxScore(simulated);

  assert.equal(box.gameId, game.id);

  assert.equal(
    sum(box.home.batting, row => row.runs),
    simulated.result.homeRuns
  );

  assert.equal(
    sum(box.away.batting, row => row.runs),
    simulated.result.awayRuns
  );

  assert.equal(
    sum(box.home.batting, row => row.hits),
    simulated.homeHits
  );

  assert.equal(
    sum(box.away.batting, row => row.hits),
    simulated.awayHits
  );

  assert.equal(
    sum(box.home.batting, row => row.plateAppearances),
    simulated.homePlateAppearances
  );

  assert.equal(
    sum(box.away.batting, row => row.plateAppearances),
    simulated.awayPlateAppearances
  );

  for (const team of [box.home, box.away]) {
    for (const row of team.batting) {
      assert.equal(
        row.hits,
        row.singles +
        row.doubles +
        row.triples +
        row.homeRuns
      );

      assert.equal(
        row.totalBases,
        row.singles +
        row.doubles * 2 +
        row.triples * 3 +
        row.homeRuns * 4
      );

      assert.equal(
        row.plateAppearances,
        row.atBats + row.walks + row.hitByPitch
      );

      assert.ok(row.hits <= row.atBats);
    }
  }

  for (const [batting, pitching] of [
    [box.home.batting, box.away.pitching],
    [box.away.batting, box.home.pitching],
  ] as const) {
    assert.equal(
      sum(batting, row => row.hits),
      sum(pitching, row => row.hitsAllowed)
    );

    assert.equal(
      sum(batting, row => row.runs),
      sum(pitching, row => row.runsAllowed)
    );

    assert.equal(
      sum(batting, row => row.walks),
      sum(pitching, row => row.walksAllowed)
    );

    assert.equal(
      sum(batting, row => row.strikeouts),
      sum(pitching, row => row.strikeouts)
    );

    assert.equal(
      sum(batting, row => row.homeRuns),
      sum(pitching, row => row.homeRunsAllowed)
    );

    assert.equal(
      sum(batting, row => row.plateAppearances),
      sum(pitching, row => row.battersFaced)
    );

    assert.equal(
      sum(batting, row => row.hitByPitch),
      sum(pitching, row => row.hitBatters)
    );
  }

  assert.equal(
    sum(box.home.pitching, row => row.outsRecorded),
    sum(simulated.innings, inning => inning.top.outs)
  );

  assert.equal(
    sum(box.away.pitching, row => row.outsRecorded),
    sum(
      simulated.innings,
      inning => inning.bottom?.outs ?? 0
    )
  );

  assert.deepEqual(simulated, original);
}

console.log("Individual batting statistics: PASS");
console.log("Individual pitching statistics: PASS");
console.log("Run totals reconcile with final scores: PASS");
console.log("Hit totals reconcile with game results: PASS");
console.log("Plate appearance accounting: PASS");
console.log("Hit type accounting: PASS");
console.log("Total bases accounting: PASS");
console.log("At-bat accounting: PASS");
console.log("Opposing batting and pitching totals reconcile: PASS");
console.log("Pitching outs reconcile with innings: PASS");
console.log("Original simulation results unchanged: PASS");
console.log("500 COMPLETE GAME BOX SCORES VERIFIED");
console.log("ALL BOX SCORE CHECKS PASSED");
