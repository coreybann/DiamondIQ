import assert from "node:assert/strict";

import {
  GM_AWARD_TYPES,
  type GMAwardCandidate,
  type GMAwardResult,
  type GMLeagueLeader,
  type GMAllStarSelection,
  type GMAllStarGameResult,
  type GMAwardsSeasonState,
  type GMAwardsHistory,
} from "../../src/lib/play-gm/awardsTypes";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

assert.equal(GM_AWARD_TYPES.length, 5);
pass("Five major award categories supported");

assert.equal(new Set(GM_AWARD_TYPES).size, 5);
pass("Award categories are unique");

assert.ok(GM_AWARD_TYPES.includes("mvp"));
pass("MVP supported");

assert.ok(GM_AWARD_TYPES.includes("cy-young"));
pass("Cy Young supported");

assert.ok(GM_AWARD_TYPES.includes("rookie-of-the-year"));
pass("Rookie of the Year supported");

assert.ok(GM_AWARD_TYPES.includes("silver-slugger"));
pass("Silver Slugger supported");

assert.ok(GM_AWARD_TYPES.includes("gold-glove"));
pass("Gold Glove supported");

const candidate: GMAwardCandidate = {
  playerId: 100,
  playerName: "Test Player",
  teamId: 1,
  league: "AL",
  awardType: "mvp",
  position: null,
  score: 95,
  statistics: {
    homeRuns: 40,
    war: null,
  },
  eligible: true,
  eligibilityReason: "Qualified",
};

assert.equal(candidate.league, "AL");
pass("League-specific award candidates supported");

assert.equal(candidate.statistics.war, null);
pass("Unavailable statistics remain unknown");

assert.equal(candidate.eligible, true);
pass("Candidate eligibility recorded");

const award: GMAwardResult = {
  id: "2027:AL:mvp",
  season: 2027,
  league: "AL",
  awardType: "mvp",
  position: null,
  announcedDate: "2027-11-15",
  winnerPlayerId: 100,
  winnerPlayerName: "Test Player",
  winnerTeamId: 1,
  votingResults: [{
    playerId: 100,
    firstPlaceVotes: 25,
    totalPoints: 380,
    rank: 1,
  }],
};

assert.equal(award.winnerPlayerId, 100);
pass("Award winners recorded");

assert.equal(
  award.votingResults[0].totalPoints,
  380
);
pass("Award voting results preserved");

const positionalAward: GMAwardResult = {
  ...award,
  id: "2027:AL:silver-slugger:SS",
  awardType: "silver-slugger",
  position: "SS",
};

assert.equal(positionalAward.position, "SS");
pass("Position-specific awards supported");

const leader: GMLeagueLeader = {
  season: 2027,
  league: "AL",
  category: "home-runs",
  playerId: 100,
  playerName: "Test Player",
  teamId: 1,
  value: 40,
  rank: 1,
};

assert.equal(leader.value, 40);
pass("Statistical league leaders supported");

const selection: GMAllStarSelection = {
  playerId: 100,
  playerName: "Test Player",
  teamId: 1,
  league: "AL",
  position: "SS",
  role: "starter",
  selectionMethod: "voting",
  selectionDate: "2027-07-01",
  status: "selected",
};

assert.equal(selection.role, "starter");
pass("All-Star starting selections supported");

const replacement: GMAllStarSelection = {
  ...selection,
  playerId: 200,
  role: "reserve",
  selectionMethod: "replacement",
};

assert.equal(
  replacement.selectionMethod,
  "replacement"
);
pass("All-Star replacements supported");

const result: GMAllStarGameResult = {
  gameId: "all-star-2027",
  season: 2027,
  date: "2027-07-13",
  hostTeamId: null,
  americanLeagueRuns: 5,
  nationalLeagueRuns: 3,
  winningLeague: "AL",
  innings: 9,
  mvpPlayerId: 100,
};

assert.equal(result.winningLeague, "AL");
pass("All-Star Game results supported");

assert.equal(result.mvpPlayerId, 100);
pass("All-Star Game MVP supported");

const state: GMAwardsSeasonState = {
  modelVersion: 1,
  season: 2027,
  initializedDate: "2026-12-06",
  status: "completed",
  candidates: [candidate],
  results: [award, positionalAward],
  leagueLeaders: [leader],
  allStar: {
    season: 2027,
    gameDate: result.date,
    hostTeamId: null,
    status: "completed",
    selections: [selection, replacement],
    result,
  },
};

assert.equal(state.modelVersion, 1);
pass("Versioned seasonal awards state supported");

const history: GMAwardsHistory = {
  modelVersion: 1,
  seasons: [{
    season: 2027,
    archivedDate: "2027-11-16",
    results: state.results,
    leagueLeaders: state.leagueLeaders,
    allStar: state.allStar,
  }],
};

assert.equal(history.seasons[0].season, 2027);
pass("Permanent annual awards history supported");

const legacy: Pick<
  GMUniverse,
  "awards" | "awardsHistory"
> = {};

assert.equal(legacy.awards, undefined);
assert.equal(legacy.awardsHistory, undefined);
pass("Existing franchise saves remain compatible");

const restored = JSON.parse(
  JSON.stringify({ state, history })
);

assert.deepEqual(restored.state, state);
assert.deepEqual(restored.history, history);
pass("Awards and All-Star records survive serialization");

assert.equal(passed, 22);

console.log();
console.log("AWARDS TYPE CHECKS: 22/22 PASS");
console.log("AWARDS AND ALL-STAR TYPES: PASS");
