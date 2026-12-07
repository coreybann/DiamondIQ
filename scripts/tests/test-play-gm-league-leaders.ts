import assert from "node:assert/strict";

import {
  calculateLeagueLeaders,
  calculateAllLeagueLeaders,
  GM_SUPPORTED_LEADER_CATEGORIES,
  GM_UNAVAILABLE_LEADER_CATEGORIES,
} from "../../src/lib/play-gm/calculateLeagueLeaders";

import type {
  GMMVPPlayerInput,
} from "../../src/lib/play-gm/evaluateMVPCandidates";

import type {
  GMLeagueLeaderCategory,
} from "../../src/lib/play-gm/awardsTypes";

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
  position: "RF",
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
    runsBattedIn: 115,
    walks: 85,
    strikeouts: 120,
    hitByPitch: 5,
    totalBases: 345,
  },
  pitching: null,
};

const tied: GMMVPPlayerInput = {
  ...hitter,
  playerId: 200,
  batting: {
    ...hitter.batting!,
    playerId: 200,
  },
};

const average: GMMVPPlayerInput = {
  ...hitter,
  playerId: 300,
  batting: {
    ...hitter.batting!,
    playerId: 300,
    hits: 140,
    singles: 90,
    doubles: 25,
    triples: 5,
    homeRuns: 20,
    totalBases: 235,
  },
};

const limited: GMMVPPlayerInput = {
  ...hitter,
  playerId: 400,
  batting: {
    ...hitter.batting!,
    playerId: 400,
    games: 10,
    plateAppearances: 40,
    atBats: 35,
    hits: 20,
    singles: 10,
    doubles: 5,
    triples: 0,
    homeRuns: 5,
    totalBases: 40,
    walks: 5,
    hitByPitch: 0,
    runs: 10,
    runsBattedIn: 15,
    strikeouts: 5,
  },
};

const pitcher: GMMVPPlayerInput = {
  ...hitter,
  playerId: 500,
  playerName: "Elite Pitcher",
  position: "P",
  batting: null,
  pitching: {
    playerId: 500,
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
  },
};

const secondPitcher: GMMVPPlayerInput = {
  ...pitcher,
  playerId: 600,
  pitching: {
    ...pitcher.pitching!,
    playerId: 600,
    hitsAllowed: 190,
    walksAllowed: 60,
    strikeouts: 180,
  },
};

const reliever: GMMVPPlayerInput = {
  ...pitcher,
  playerId: 700,
  pitching: {
    ...pitcher.pitching!,
    playerId: 700,
    games: 60,
    battersFaced: 250,
    outsRecorded: 210,
    hitsAllowed: 35,
    runsAllowed: 12,
    walksAllowed: 10,
    strikeouts: 100,
    homeRunsAllowed: 3,
  },
};

const nationalLeague: GMMVPPlayerInput = {
  ...hitter,
  playerId: 800,
  league: "NL",
  batting: {
    ...hitter.batting!,
    playerId: 800,
  },
};

const players = [
  average,
  limited,
  tied,
  hitter,
  pitcher,
  secondPitcher,
  reliever,
  nationalLeague,
];

const snapshot = structuredClone(players);

function leaders(
  category: GMLeagueLeaderCategory,
  limit = 10
) {
  return calculateLeagueLeaders(
    players, 2027, "AL", category, limit
  );
}

assert.equal(GM_SUPPORTED_LEADER_CATEGORIES.length, 9);
pass("Nine available statistical categories supported");

assert.equal(GM_UNAVAILABLE_LEADER_CATEGORIES.length, 5);
pass("Unavailable categories explicitly identified");

const homeRuns = leaders("home-runs");

assert.equal(homeRuns[0].value, 40);
pass("Home run leaders calculated");

assert.equal(homeRuns[0].rank, 1);
assert.equal(homeRuns[1].rank, 1);
pass("Tied players share the same rank");

assert.equal(homeRuns[2].rank, 3);
pass("Competition ranking preserved");

assert.equal(leaders("home-runs", 1).length, 2);
pass("Ties preserved at leaderboard cutoff");

assert.equal(homeRuns[0].playerId, 100);
pass("Deterministic ordering for tied players");

assert.equal(leaders("hits")[0].value, 180);
pass("Hits leaderboard calculated");

assert.equal(leaders("runs")[0].value, 110);
pass("Runs leaderboard calculated");

assert.equal(leaders("runs-batted-in")[0].value, 115);
pass("RBI leaderboard calculated");

assert.equal(
  leaders("batting-average")[0].value,
  180 / 560
);
pass("Batting average calculated");

assert.ok(
  !leaders("batting-average").some(
    row => row.playerId === 400
  )
);
pass("Unqualified batting average excluded");

assert.ok(
  homeRuns.some(row => row.playerId === 400)
);
pass("Counting statistics do not require rate qualification");

assert.equal(
  leaders("slugging-percentage")[0].value,
  345 / 560
);
pass("Slugging percentage calculated");

assert.equal(leaders("strikeouts")[0].value, 240);
pass("Pitching strikeouts leaderboard calculated");

assert.equal(leaders("innings-pitched")[0].value, 200);
pass("Innings pitched leaderboard calculated");

assert.equal(leaders("whip")[0].value, 0.95);
pass("WHIP calculated");

assert.equal(leaders("whip")[0].playerId, 500);
pass("Lower WHIP ranks first");

assert.ok(
  !leaders("whip").some(
    row => row.playerId === 700
  )
);
pass("Unqualified pitching rate excluded");

assert.ok(
  leaders("strikeouts").some(
    row => row.playerId === 700
  )
);
pass("Relievers included in counting statistics");

assert.ok(
  !homeRuns.some(row => row.league === "NL")
);
pass("American League leaderboard isolated");

assert.equal(
  calculateLeagueLeaders(
    players, 2027, "NL", "home-runs"
  )[0].playerId,
  800
);
pass("National League leaderboard isolated");

for (const category of GM_UNAVAILABLE_LEADER_CATEGORIES) {
  assert.deepEqual(leaders(category), []);
}
pass("Missing statistics do not generate fabricated leaders");

const all = calculateAllLeagueLeaders(players, 2027);

assert.ok(all.some(row => row.league === "AL"));
assert.ok(all.some(row => row.league === "NL"));
pass("Combined league leaderboards generated");

assert.ok(all.every(row => row.season === 2027));
pass("Season attribution preserved");

assert.throws(() =>
  calculateLeagueLeaders(
    [hitter, hitter],
    2027,
    "AL",
    "hits"
  )
);
pass("Duplicate players rejected");

assert.throws(() =>
  calculateLeagueLeaders(
    players, 2027, "AL", "hits", 0
  )
);
pass("Invalid leaderboard limit rejected");

assert.deepEqual(
  calculateAllLeagueLeaders(players, 2027),
  all
);
pass("Leaderboard generation deterministic");

assert.deepEqual(players, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 29);

console.log();
console.log("LEAGUE LEADER CHECKS: 29/29 PASS");
console.log("STATISTICAL LEAGUE LEADERS: PASS");
