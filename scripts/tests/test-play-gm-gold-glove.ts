import assert from "node:assert/strict";

import {
  GM_GOLD_GLOVE_POSITIONS,
  evaluateGoldGlovePlayer,
  rankGoldGloveCandidates,
  type GMGoldGloveInput,
} from "../../src/lib/play-gm/evaluateGoldGloveCandidates";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const defender: GMGoldGloveInput = {
  playerId: 100,
  playerName: "Elite Defender",
  teamId: 1,
  league: "AL",
  position: "SS",
  teamGames: 162,
  gamesPlayed: 150,
  defensiveInnings: 1250,
  putouts: 200,
  assists: 400,
  errors: 10,
  defensiveRunsSaved: 20,
  outsAboveAverage: 18,
};

const snapshot = structuredClone(defender);
const elite = evaluateGoldGlovePlayer(defender);

assert.equal(elite.eligible, true);
pass("Qualified defender eligible");

assert.equal(elite.awardType, "gold-glove");
pass("Correct award classification");

assert.equal(elite.position, "SS");
pass("Defensive position preserved");

assert.equal(elite.score, 20);
pass("Defensive runs saved used for scoring");

assert.equal(elite.statistics.totalChances, 610);
pass("Total defensive chances calculated");

assert.equal(
  elite.statistics.fieldingPercentage,
  600 / 610
);
pass("Fielding percentage calculated");

assert.equal(
  elite.statistics.outsAboveAverage,
  18
);
pass("Available advanced defensive metrics preserved");

const fallback = evaluateGoldGlovePlayer({
  ...defender,
  defensiveRunsSaved: null,
});

assert.equal(fallback.eligible, true);
assert.equal(fallback.score, 13.5);
pass("Available OAA supports fallback scoring");

const unknown = evaluateGoldGlovePlayer({
  ...defender,
  defensiveRunsSaved: null,
  outsAboveAverage: null,
});

assert.equal(unknown.eligible, false);
pass("Missing advanced defensive data prevents eligibility");

assert.equal(unknown.score, 0);
pass("Missing data does not generate an award score");

assert.equal(
  unknown.statistics.defensiveValue,
  null
);
pass("Unknown defensive value remains unknown");

const missingInnings = evaluateGoldGlovePlayer({
  ...defender,
  defensiveInnings: null,
});

assert.equal(missingInnings.eligible, false);
pass("Unknown defensive workload excluded");

assert.equal(
  evaluateGoldGlovePlayer({
    ...defender,
    defensiveInnings: 100,
  }).eligible,
  false
);
pass("Insufficient defensive workload excluded");

assert.equal(
  evaluateGoldGlovePlayer({
    ...defender,
    position: "DH",
  }).eligible,
  false
);
pass("Designated hitters excluded");

assert.equal(
  evaluateGoldGlovePlayer({
    ...defender,
    position: "OF",
  }).eligible,
  false
);
pass("Specific outfield position required");

assert.equal(
  evaluateGoldGlovePlayer({
    ...defender,
    position: "P",
    defensiveInnings: 180,
  }).eligible,
  true
);
pass("Pitcher-specific defensive workload supported");

assert.equal(GM_GOLD_GLOVE_POSITIONS.length, 9);
pass("Nine traditional defensive positions supported");

const average: GMGoldGloveInput = {
  ...defender,
  playerId: 200,
  defensiveRunsSaved: 2,
  outsAboveAverage: 1,
};

const belowAverage = evaluateGoldGlovePlayer({
  ...defender,
  defensiveRunsSaved: -5,
});

assert.equal(belowAverage.score, -5);
pass("Negative defensive performance preserved");

const ranked = rankGoldGloveCandidates(
  [average, defender],
  "AL",
  "SS"
);

assert.equal(ranked.length, 2);
assert.equal(ranked[0].playerId, 100);
pass("Superior defenders ranked first");

assert.equal(
  rankGoldGloveCandidates(
    [defender],
    "NL",
    "SS"
  ).length,
  0
);
pass("League separation enforced");

assert.equal(
  rankGoldGloveCandidates(
    [defender],
    "AL",
    "2B"
  ).length,
  0
);
pass("Position separation enforced");

assert.equal(
  rankGoldGloveCandidates(
    [{
      ...defender,
      defensiveRunsSaved: null,
      outsAboveAverage: null,
    }],
    "AL",
    "SS"
  ).length,
  0
);
pass("No winner candidates generated without defensive data");

assert.throws(() =>
  rankGoldGloveCandidates(
    [defender, defender],
    "AL",
    "SS"
  )
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  evaluateGoldGlovePlayer({
    ...defender,
    errors: -1,
  })
);
pass("Invalid fielding counts rejected");

assert.throws(() =>
  evaluateGoldGlovePlayer({
    ...defender,
    defensiveRunsSaved: Infinity,
  })
);
pass("Nonfinite defensive metrics rejected");

assert.deepEqual(
  evaluateGoldGlovePlayer(defender),
  elite
);
pass("Gold Glove scoring deterministic");

assert.deepEqual(defender, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 27);

console.log();
console.log("GOLD GLOVE CHECKS: 27/27 PASS");
console.log("GOLD GLOVE EVALUATION: PASS");
