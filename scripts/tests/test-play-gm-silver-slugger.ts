import assert from "node:assert/strict";

import {
  GM_SILVER_SLUGGER_POSITIONS,
  getSilverSluggerPosition,
  evaluateSilverSluggerPlayer,
  rankSilverSluggerCandidates,
} from "../../src/lib/play-gm/evaluateSilverSluggerCandidates";

import type {
  GMMVPPlayerInput,
} from "../../src/lib/play-gm/evaluateMVPCandidates";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const hitter: GMMVPPlayerInput = {
  playerId: 100,
  playerName: "Elite Hitter",
  teamId: 1,
  league: "AL",
  position: "SS",
  teamGames: 162,
  batting: {
    playerId: 100,
    teamId: 1,
    games: 150,
    plateAppearances: 650,
    atBats: 560,
    runs: 110,
    hits: 180,
    singles: 100,
    doubles: 35,
    triples: 5,
    homeRuns: 40,
    runsBattedIn: 110,
    walks: 85,
    strikeouts: 120,
    hitByPitch: 5,
    totalBases: 345,
  },
  pitching: null,
};

const snapshot = structuredClone(hitter);

const elite = evaluateSilverSluggerPlayer(hitter);

assert.equal(elite.eligible, true);
pass("Qualified offensive player eligible");

assert.equal(elite.awardType, "silver-slugger");
pass("Correct award classification");

assert.equal(elite.position, "SS");
pass("Infield position preserved");

assert.ok(elite.score > 0);
pass("Offensive production receives positive score");

assert.equal(
  elite.statistics.battingAverage,
  180 / 560
);
pass("Batting average calculated");

assert.equal(
  elite.statistics.sluggingPercentage,
  345 / 560
);
pass("Slugging percentage calculated");

assert.equal(
  elite.statistics.isolatedPower,
  345 / 560 - 180 / 560
);
pass("Isolated power calculated");

assert.equal(
  elite.statistics.walkPercentage,
  85 / 650
);
pass("Walk percentage calculated");

assert.equal(elite.statistics.onBasePercentage, null);
pass("Unavailable exact OBP remains unknown");

assert.equal(elite.statistics.ops, null);
pass("Unavailable exact OPS remains unknown");

assert.equal(getSilverSluggerPosition("LF"), "OF");
assert.equal(getSilverSluggerPosition("CF"), "OF");
assert.equal(getSilverSluggerPosition("RF"), "OF");
pass("Outfield positions grouped together");

assert.equal(GM_SILVER_SLUGGER_POSITIONS.length, 8);
pass("Eight positional award groups supported");

assert.equal(
  evaluateSilverSluggerPlayer({
    ...hitter,
    position: "DH",
  }).eligible,
  true
);
pass("Designated hitters eligible");

assert.equal(
  evaluateSilverSluggerPlayer({
    ...hitter,
    position: "UTIL",
  }).eligible,
  true
);
pass("Utility hitters eligible");

assert.equal(
  evaluateSilverSluggerPlayer({
    ...hitter,
    position: "P",
  }).eligible,
  false
);
pass("Pitcher position excluded");

assert.equal(
  evaluateSilverSluggerPlayer({
    ...hitter,
    position: null,
  }).eligible,
  false
);
pass("Unknown positions excluded");

const average: GMMVPPlayerInput = {
  ...hitter,
  playerId: 200,
  batting: {
    ...hitter.batting!,
    playerId: 200,
    hits: 135,
    singles: 95,
    doubles: 25,
    triples: 0,
    homeRuns: 15,
    totalBases: 220,
    walks: 40,
  },
};

assert.ok(
  elite.score >
  evaluateSilverSluggerPlayer(average).score
);
pass("Superior offensive performance rewarded");

const limited = evaluateSilverSluggerPlayer({
  ...hitter,
  batting: null,
});

assert.equal(limited.eligible, false);
assert.equal(limited.score, 0);
pass("Players without batting participation excluded");

const ranked = rankSilverSluggerCandidates(
  [average, hitter],
  "AL",
  "SS"
);

assert.equal(ranked.length, 2);
assert.equal(ranked[0].playerId, 100);
pass("Position-specific candidates ranked");

assert.equal(
  rankSilverSluggerCandidates(
    [hitter],
    "NL",
    "SS"
  ).length,
  0
);
pass("League separation enforced");

assert.equal(
  rankSilverSluggerCandidates(
    [hitter],
    "AL",
    "2B"
  ).length,
  0
);
pass("Different positional groups separated");

assert.equal(
  rankSilverSluggerCandidates(
    [
      {...hitter, position: "LF"},
      {...average, position: "CF"},
    ],
    "AL",
    "OF"
  ).length,
  2
);
pass("All outfield positions compete together");

assert.throws(() =>
  rankSilverSluggerCandidates(
    [hitter, hitter],
    "AL",
    "SS"
  )
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  evaluateSilverSluggerPlayer({
    ...hitter,
    batting: {
      ...hitter.batting!,
      hits: -1,
    },
  })
);
pass("Invalid offensive statistics rejected");

assert.deepEqual(
  evaluateSilverSluggerPlayer(hitter),
  elite
);
pass("Silver Slugger scoring deterministic");

assert.deepEqual(hitter, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 26);

console.log();
console.log("SILVER SLUGGER CHECKS: 26/26 PASS");
console.log("SILVER SLUGGER EVALUATION: PASS");
