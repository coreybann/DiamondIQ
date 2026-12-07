import assert from "node:assert/strict";

import {
  evaluateMVPPlayer,
  rankMVPCandidates,
  type GMMVPPlayerInput,
} from "../../src/lib/play-gm/evaluateMVPCandidates";

import type {
  GMSeasonBattingStats,
  GMSeasonPitchingStats,
} from "../../src/lib/play-gm/accumulateSeasonStatistics";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const batting: GMSeasonBattingStats = {
  playerId: 100,
  teamId: 1,
  games: 155,
  plateAppearances: 650,
  atBats: 560,
  runs: 110,
  hits: 180,
  singles: 100,
  doubles: 35,
  triples: 0,
  homeRuns: 45,
  runsBattedIn: 120,
  walks: 85,
  strikeouts: 130,
  hitByPitch: 5,
  totalBases: 350,
};

const pitching: GMSeasonPitchingStats = {
  playerId: 100,
  teamId: 1,
  games: 32,
  battersFaced: 800,
  outsRecorded: 600,
  hitsAllowed: 145,
  runsAllowed: 60,
  walksAllowed: 45,
  strikeouts: 240,
  homeRunsAllowed: 20,
  hitBatters: 5,
};

const hitter: GMMVPPlayerInput = {
  playerId: 100,
  playerName: "Elite Hitter",
  teamId: 1,
  league: "AL",
  position: "RF",
  teamGames: 162,
  batting,
  pitching: null,
};

const pitcher: GMMVPPlayerInput = {
  ...hitter,
  playerId: 200,
  playerName: "Elite Pitcher",
  position: "P",
  batting: null,
  pitching: {
    ...pitching,
    playerId: 200,
  },
};

const averageHitter: GMMVPPlayerInput = {
  ...hitter,
  playerId: 300,
  playerName: "Average Hitter",
  batting: {
    ...batting,
    playerId: 300,
    hits: 135,
    singles: 95,
    doubles: 25,
    homeRuns: 15,
    totalBases: 205,
    walks: 40,
  },
};

const snapshot = structuredClone(hitter);

const elite = evaluateMVPPlayer(hitter);
const ace = evaluateMVPPlayer(pitcher);
const average = evaluateMVPPlayer(averageHitter);

assert.equal(elite.eligible, true);
pass("Elite hitter eligible");

assert.equal(ace.eligible, true);
pass("Elite pitcher eligible");

assert.equal(elite.awardType, "mvp");
pass("Correct award classification");

assert.ok(elite.score > average.score);
pass("Superior offensive performance rewarded");

assert.ok(ace.score > 0);
pass("Pitching contribution recognized");

assert.equal(
  elite.statistics.battingAverage,
  180 / 560
);
pass("Batting average calculated");

assert.equal(
  elite.statistics.sluggingPercentage,
  350 / 560
);
pass("Slugging percentage calculated");

assert.equal(
  ace.statistics.inningsPitched,
  200
);
pass("Pitching workload calculated");

assert.equal(
  ace.statistics.whip,
  0.95
);
pass("WHIP calculated");

assert.equal(
  ace.statistics.runsAllowedPerNine,
  2.7
);
pass("Runs allowed per nine calculated");

assert.equal(ace.statistics.era, null);
pass("Unavailable earned runs not fabricated");

assert.equal(elite.statistics.war, null);
pass("Unavailable WAR not fabricated");

assert.equal(elite.statistics.defensiveValue, null);
pass("Unavailable defensive value not fabricated");

const twoWay = evaluateMVPPlayer({
  ...hitter,
  pitching,
});

assert.ok(twoWay.score > elite.score);
pass("Two-way offensive and pitching value combined");

assert.ok(twoWay.score > ace.score);
pass("Two-way contributions preserved");

const poorPitcher = evaluateMVPPlayer({
  ...pitcher,
  pitching: {
    ...pitcher.pitching!,
    runsAllowed: 120,
  },
});

assert.ok(ace.score > poorPitcher.score);
pass("Superior run prevention rewarded");

const limited = evaluateMVPPlayer({
  ...hitter,
  batting: {
    ...batting,
    games: 2,
    plateAppearances: 8,
    atBats: 8,
    hits: 4,
    singles: 4,
    doubles: 0,
    triples: 0,
    homeRuns: 0,
    walks: 0,
    hitByPitch: 0,
    totalBases: 4,
  },
});

assert.equal(limited.eligible, false);
assert.equal(limited.score, 0);
pass("Insufficient participation excluded");

const ranked = rankMVPCandidates([
  averageHitter,
  hitter,
  pitcher,
], "AL");

assert.equal(ranked.length, 3);
pass("Eligible candidates ranked");

assert.ok(
  ranked.every(
    (row, i) =>
      i === 0 ||
      ranked[i - 1].score >= row.score
  )
);
pass("Candidates sorted by descending score");

assert.equal(
  rankMVPCandidates([hitter, pitcher], "NL")
    .length,
  0
);
pass("League separation enforced");

assert.throws(() =>
  rankMVPCandidates([hitter, hitter], "AL")
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  evaluateMVPPlayer({
    ...hitter,
    batting: {
      ...batting,
      hits: -1,
    },
  })
);
pass("Invalid performance counts rejected");

assert.throws(() =>
  evaluateMVPPlayer({
    ...hitter,
    batting: {
      ...batting,
      playerId: 999,
    },
  })
);
pass("Mismatched player statistics rejected");

assert.deepEqual(
  evaluateMVPPlayer(hitter),
  elite
);
pass("MVP scoring deterministic");

assert.deepEqual(hitter, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 25);

console.log();
console.log("MVP EVALUATION CHECKS: 25/25 PASS");
console.log("MVP EVALUATION: PASS");
