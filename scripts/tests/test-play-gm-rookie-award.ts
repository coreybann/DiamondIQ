import assert from "node:assert/strict";

import {
  evaluateRookieAwardPlayer,
  rankRookieAwardCandidates,
  type GMRookieAwardInput,
} from "../../src/lib/play-gm/evaluateRookieAwardCandidates";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const hitter: GMRookieAwardInput = {
  playerId: 100,
  playerName: "Rookie Hitter",
  teamId: 1,
  league: "AL",
  position: "SS",
  teamGames: 162,
  priorAtBats: 40,
  priorPitchingOuts: 0,
  priorActiveRosterDays: 20,
  batting: {
    playerId: 100,
    teamId: 1,
    games: 140,
    plateAppearances: 550,
    atBats: 480,
    runs: 80,
    hits: 145,
    singles: 85,
    doubles: 30,
    triples: 5,
    homeRuns: 25,
    runsBattedIn: 85,
    walks: 65,
    strikeouts: 110,
    hitByPitch: 5,
    totalBases: 260,
  },
  pitching: null,
};

const pitcher: GMRookieAwardInput = {
  ...hitter,
  playerId: 200,
  playerName: "Rookie Pitcher",
  position: "P",
  priorAtBats: 0,
  priorPitchingOuts: 30,
  batting: null,
  pitching: {
    playerId: 200,
    teamId: 1,
    games: 28,
    battersFaced: 650,
    outsRecorded: 480,
    hitsAllowed: 120,
    runsAllowed: 55,
    walksAllowed: 45,
    strikeouts: 175,
    homeRunsAllowed: 18,
    hitBatters: 5,
  },
};

const snapshot = structuredClone(hitter);

const offensive = evaluateRookieAwardPlayer(hitter);
const pitching = evaluateRookieAwardPlayer(pitcher);

assert.equal(offensive.eligible, true);
pass("Verified rookie hitter eligible");

assert.equal(pitching.eligible, true);
pass("Verified rookie pitcher eligible");

assert.equal(
  offensive.awardType,
  "rookie-of-the-year"
);
pass("Correct award classification");

assert.ok(offensive.score > 0);
pass("Offensive performance rewarded");

assert.ok(pitching.score > 0);
pass("Pitching performance rewarded");

assert.equal(
  evaluateRookieAwardPlayer({
    ...hitter,
    priorAtBats: 130,
    priorPitchingOuts: 150,
    priorActiveRosterDays: 45,
  }).eligible,
  true
);
pass("Rookie eligibility boundaries supported");

assert.equal(
  evaluateRookieAwardPlayer({
    ...hitter,
    priorAtBats: 131,
  }).eligible,
  false
);
pass("Excess prior at-bats disqualify player");

assert.equal(
  evaluateRookieAwardPlayer({
    ...pitcher,
    priorPitchingOuts: 151,
  }).eligible,
  false
);
pass("Excess prior pitching innings disqualify player");

assert.equal(
  evaluateRookieAwardPlayer({
    ...hitter,
    priorActiveRosterDays: 46,
  }).eligible,
  false
);
pass("Excess prior roster days disqualify player");

const unknown = evaluateRookieAwardPlayer({
  ...hitter,
  priorActiveRosterDays: null,
});

assert.equal(unknown.eligible, false);
pass("Incomplete rookie history excluded");

assert.equal(unknown.score, 0);
pass("Unknown rookie status receives no award score");

assert.equal(
  unknown.statistics.priorActiveRosterDays,
  null
);
pass("Missing historical data remains unknown");

const partialSeason = evaluateRookieAwardPlayer({
  ...hitter,
  batting: {
    ...hitter.batting!,
    games: 50,
    plateAppearances: 200,
    atBats: 175,
    hits: 60,
    singles: 35,
    doubles: 15,
    triples: 0,
    homeRuns: 10,
    totalBases: 105,
    walks: 23,
    hitByPitch: 2,
    runs: 35,
    runsBattedIn: 35,
    strikeouts: 40,
  },
});

assert.equal(partialSeason.eligible, true);
pass("Partial-season rookies can qualify");

assert.ok(partialSeason.score > 0);
pass("MVP participation threshold does not suppress rookie scoring");

const limited = evaluateRookieAwardPlayer({
  ...hitter,
  batting: null,
  pitching: null,
});

assert.equal(limited.eligible, false);
pass("Players without MLB appearances excluded");

const twoWay = evaluateRookieAwardPlayer({
  ...hitter,
  pitching: {
    ...pitcher.pitching!,
    playerId: hitter.playerId,
  },
});

assert.ok(twoWay.score > offensive.score);
assert.ok(twoWay.score > pitching.score);
pass("Two-way rookie contributions combined");

const ranked = rankRookieAwardCandidates([
  hitter,
  pitcher,
  {
    ...hitter,
    playerId: 300,
    priorAtBats: 500,
    batting: {
      ...hitter.batting!,
      playerId: 300,
    },
  },
], "AL");

assert.equal(ranked.length, 2);
pass("Only eligible rookies ranked");

assert.ok(ranked[0].score >= ranked[1].score);
pass("Candidates ranked by performance");

assert.equal(
  rankRookieAwardCandidates(
    [hitter, pitcher],
    "NL"
  ).length,
  0
);
pass("League separation enforced");

assert.throws(() =>
  rankRookieAwardCandidates(
    [hitter, hitter],
    "AL"
  )
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  evaluateRookieAwardPlayer({
    ...hitter,
    priorAtBats: -1,
  })
);
pass("Invalid rookie history rejected");

assert.deepEqual(
  evaluateRookieAwardPlayer(hitter),
  offensive
);
pass("Rookie scoring deterministic");

assert.deepEqual(hitter, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 23);

console.log();
console.log("ROOKIE AWARD CHECKS: 23/23 PASS");
console.log("ROOKIE AWARD EVALUATION: PASS");
