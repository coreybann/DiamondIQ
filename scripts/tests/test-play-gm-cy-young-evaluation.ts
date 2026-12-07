import assert from "node:assert/strict";

import {
  evaluateCyYoungPlayer,
  rankCyYoungCandidates,
} from "../../src/lib/play-gm/evaluateCyYoungCandidates";

import type {
  GMMVPPlayerInput,
} from "../../src/lib/play-gm/evaluateMVPCandidates";

import type {
  GMSeasonPitchingStats,
} from "../../src/lib/play-gm/accumulateSeasonStatistics";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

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

const starter: GMMVPPlayerInput = {
  playerId: 100,
  playerName: "Elite Starter",
  teamId: 1,
  league: "AL",
  position: "P",
  teamGames: 162,
  batting: null,
  pitching,
};

const reliever: GMMVPPlayerInput = {
  ...starter,
  playerId: 200,
  playerName: "Elite Reliever",
  pitching: {
    ...pitching,
    playerId: 200,
    games: 65,
    battersFaced: 250,
    outsRecorded: 210,
    hitsAllowed: 35,
    runsAllowed: 12,
    walksAllowed: 15,
    strikeouts: 100,
    homeRunsAllowed: 4,
  },
};

const average: GMMVPPlayerInput = {
  ...starter,
  playerId: 300,
  playerName: "Average Starter",
  pitching: {
    ...pitching,
    playerId: 300,
    hitsAllowed: 200,
    runsAllowed: 100,
    walksAllowed: 70,
    strikeouts: 160,
    homeRunsAllowed: 30,
  },
};

const snapshot = structuredClone(starter);

const ace = evaluateCyYoungPlayer(starter);
const relief = evaluateCyYoungPlayer(reliever);
const ordinary = evaluateCyYoungPlayer(average);

assert.equal(ace.eligible, true);
pass("Starting pitchers eligible");

assert.equal(relief.eligible, true);
pass("Relief pitchers eligible");

assert.equal(ace.awardType, "cy-young");
pass("Correct award classification");

assert.ok(ace.score > ordinary.score);
pass("Superior overall pitching rewarded");

assert.ok(relief.score > 0);
pass("Elite relief performance recognized");

assert.equal(ace.statistics.inningsPitched, 200);
pass("Innings pitched calculated");

assert.equal(ace.statistics.runsAllowedPerNine, 2.7);
pass("Run prevention rate calculated");

assert.equal(ace.statistics.strikeoutsPerNine, 10.8);
pass("Strikeouts per nine calculated");

assert.equal(ace.statistics.walksPerNine, 2.025);
pass("Walks per nine calculated");

assert.equal(ace.statistics.homeRunsPerNine, 0.9);
pass("Home runs per nine calculated");

assert.equal(ace.statistics.whip, 0.95);
pass("WHIP calculated");

assert.equal(ace.statistics.strikeoutPercentage, 0.3);
pass("Strikeout percentage calculated");

assert.equal(ace.statistics.walkPercentage, 45 / 800);
pass("Walk percentage calculated");

assert.equal(ace.statistics.era, null);
pass("Earned run average not fabricated");

assert.equal(ace.statistics.wins, null);
pass("Pitcher wins not fabricated");

assert.equal(ace.statistics.saves, null);
pass("Saves not fabricated");

assert.equal(ace.statistics.war, null);
pass("WAR not fabricated");

const worseRunPrevention = evaluateCyYoungPlayer({
  ...starter,
  pitching: {
    ...pitching,
    runsAllowed: 90,
  },
});

assert.ok(ace.score > worseRunPrevention.score);
pass("Fewer runs allowed improves score");

const fewerStrikeouts = evaluateCyYoungPlayer({
  ...starter,
  pitching: {
    ...pitching,
    strikeouts: 180,
  },
});

assert.ok(ace.score > fewerStrikeouts.score);
pass("Strikeout dominance rewarded");

const moreWalks = evaluateCyYoungPlayer({
  ...starter,
  pitching: {
    ...pitching,
    walksAllowed: 80,
  },
});

assert.ok(ace.score > moreWalks.score);
pass("Walk prevention rewarded");

const nonPitcher = evaluateCyYoungPlayer({
  ...starter,
  position: "SS",
  pitching: null,
});

assert.equal(nonPitcher.eligible, false);
pass("Non-pitchers excluded");

const limited = evaluateCyYoungPlayer({
  ...starter,
  pitching: {
    ...pitching,
    games: 1,
    outsRecorded: 3,
    battersFaced: 3,
    hitsAllowed: 0,
    runsAllowed: 0,
    walksAllowed: 0,
    strikeouts: 3,
    homeRunsAllowed: 0,
    hitBatters: 0,
  },
});

assert.equal(limited.eligible, false);
assert.equal(limited.score, 0);
pass("Insufficient pitching workload excluded");

const ranked = rankCyYoungCandidates([
  average,
  reliever,
  starter,
], "AL");

assert.equal(ranked.length, 3);
pass("Eligible pitching candidates ranked");

assert.ok(
  ranked.every(
    (row, i) =>
      i === 0 ||
      ranked[i - 1].score >= row.score
  )
);
pass("Descending score order enforced");

assert.equal(
  rankCyYoungCandidates([starter, reliever], "NL")
    .length,
  0
);
pass("League separation enforced");

assert.throws(() =>
  rankCyYoungCandidates([starter, starter], "AL")
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  evaluateCyYoungPlayer({
    ...starter,
    pitching: {
      ...pitching,
      runsAllowed: -1,
    },
  })
);
pass("Invalid pitching statistics rejected");

assert.deepEqual(
  evaluateCyYoungPlayer(starter),
  ace
);
pass("Cy Young scoring deterministic");

assert.deepEqual(starter, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 29);

console.log();
console.log("CY YOUNG CHECKS: 29/29 PASS");
console.log("CY YOUNG EVALUATION: PASS");
