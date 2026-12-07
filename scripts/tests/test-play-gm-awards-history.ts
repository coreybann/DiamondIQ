import assert from "node:assert/strict";

import {
  archiveSeasonAwards,
  getPlayerAwardHistory,
  recordCareerAwardAchievements,
} from "../../src/lib/play-gm/archiveSeasonAwards";

import type {
  GMAwardsSeasonState,
} from "../../src/lib/play-gm/awardsTypes";

import type {
  GMPlayerCareerHistory,
} from "../../src/lib/play-gm/playerCareerHistoryTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const state: GMAwardsSeasonState = {
  modelVersion: 1,
  season: 2027,
  initializedDate: "2027-03-25",
  status: "completed",
  candidates: [],
  results: [{
    id: "2027:AL:mvp:overall:1",
    season: 2027,
    league: "AL",
    awardType: "mvp",
    position: null,
    announcedDate: "2027-11-15",
    winnerPlayerId: 100,
    winnerPlayerName: "Test Player",
    winnerTeamId: 147,
    votingResults: [{
      playerId: 100,
      firstPlaceVotes: 30,
      totalPoints: 420,
      rank: 1,
    }],
  }],
  leagueLeaders: [{
    season: 2027,
    league: "AL",
    category: "home-runs",
    playerId: 100,
    playerName: "Test Player",
    teamId: 147,
    value: 50,
    rank: 1,
  }],
  allStar: {
    season: 2027,
    gameDate: "2027-07-13",
    hostTeamId: 121,
    status: "completed",
    selections: [{
      playerId: 100,
      playerName: "Test Player",
      teamId: 147,
      league: "AL",
      position: "OF",
      role: "starter",
      selectionMethod: "performance",
      selectionDate: "2027-07-05",
      status: "selected",
    }],
    result: {
      gameId: "all-star:2027",
      season: 2027,
      date: "2027-07-13",
      hostTeamId: 121,
      americanLeagueRuns: 5,
      nationalLeagueRuns: 3,
      winningLeague: "AL",
      innings: 9,
      mvpPlayerId: 100,
    },
  },
};

const snapshot = structuredClone(state);

const archived = archiveSeasonAwards(
  undefined,
  state,
  "2027-11-16"
);

assert.equal(archived.modelVersion, 1);
pass("Awards history initialized");

assert.equal(archived.seasons.length, 1);
pass("Completed season archived");

assert.equal(archived.seasons[0].season, 2027);
pass("Season attribution preserved");

assert.deepEqual(
  archived.seasons[0].results,
  state.results
);
pass("Award winners and voting results preserved");

assert.deepEqual(
  archived.seasons[0].leagueLeaders,
  state.leagueLeaders
);
pass("Statistical leaders preserved");

assert.deepEqual(
  archived.seasons[0].allStar,
  state.allStar
);
pass("All-Star selections and game results preserved");

assert.deepEqual(
  archiveSeasonAwards(
    archived,
    state,
    "2027-11-17"
  ),
  archived
);
pass("Repeated archival is idempotent");

assert.throws(() =>
  archiveSeasonAwards(
    archived,
    {
      ...state,
      results: [],
    },
    "2027-11-16"
  )
);
pass("Completed archive cannot be overwritten");

const nextState: GMAwardsSeasonState = {
  ...structuredClone(state),
  season: 2028,
  initializedDate: "2028-03-25",
  results: [],
  leagueLeaders: [],
  allStar: {
    season: 2028,
    gameDate: null,
    hostTeamId: null,
    status: "scheduled",
    selections: [],
    result: null,
  },
};

const multiSeason = archiveSeasonAwards(
  archived,
  nextState,
  "2028-11-16"
);

assert.equal(multiSeason.seasons.length, 2);
pass("Multiple seasons preserved");

assert.equal(archived.seasons.length, 1);
pass("Existing awards history unchanged");

assert.deepEqual(
  multiSeason.seasons.map(row => row.season),
  [2027, 2028]
);
pass("Archived seasons chronologically ordered");

const playerHistory = getPlayerAwardHistory(
  multiSeason,
  100
);

assert.equal(playerHistory.awards.length, 1);
pass("Individual award history retrieved");

assert.equal(
  playerHistory.allStarSelections.length,
  1
);
pass("Individual All-Star history retrieved");

assert.deepEqual(
  playerHistory.allStarMVPSeasons,
  [2027]
);
pass("All-Star Game MVP history retrieved");

assert.deepEqual(
  getPlayerAwardHistory(multiSeason, 999),
  {
    awards: [],
    allStarSelections: [],
    allStarMVPSeasons: [],
  }
);
pass("Players without achievements handled");

const career: GMPlayerCareerHistory = {
  modelVersion: 1,
  initializedDate: "2027-03-25",
  lastUpdatedDate: "2027-03-25",
  players: [{
    identity: {
      playerId: 100,
      name: "Test Player",
      position: "OF",
      bats: "R",
      throws: "R",
    },
    firstTrackedDate: "2027-03-25",
    lastUpdatedDate: "2027-03-25",
    status: "active",
    debutDate: null,
    retirementDate: null,
    seasons: [],
    organizations: [],
    transactions: [],
    contracts: [],
    earnings: [],
    milestones: [],
  }],
};

const careerSnapshot = structuredClone(career);

const updated = recordCareerAwardAchievements(
  career,
  multiSeason
);

const milestones = updated.players[0].milestones;

assert.equal(milestones.length, 3);
pass("Three career achievements recorded");

assert.ok(
  milestones.every(
    row => row.category === "achievement"
  )
);
pass("Career achievement category assigned");

assert.ok(
  milestones.some(
    row =>
      row.description ===
      "AL Most Valuable Player"
  )
);
pass("MVP career achievement recorded");

assert.ok(
  milestones.some(
    row =>
      row.description ===
      "AL All-Star selection"
  )
);
pass("All-Star career achievement recorded");

assert.ok(
  milestones.some(
    row =>
      row.description ===
      "All-Star Game MVP"
  )
);
pass("All-Star MVP career achievement recorded");

assert.deepEqual(
  milestones.map(row => row.date),
  [
    "2027-07-05",
    "2027-07-13",
    "2027-11-15",
  ]
);
pass("Achievement dates preserved and ordered");

assert.deepEqual(
  recordCareerAwardAchievements(
    updated,
    multiSeason
  ),
  updated
);
pass("Career achievements cannot duplicate");

assert.deepEqual(career, careerSnapshot);
pass("Original career history unchanged");

assert.throws(() =>
  archiveSeasonAwards(
    undefined,
    {
      ...state,
      status: "tracking",
    },
    "2027-11-16"
  )
);
pass("Unfinished awards season cannot be archived");

assert.throws(() =>
  archiveSeasonAwards(
    undefined,
    state,
    "2027-11-01"
  )
);
pass("Future award announcements rejected");

assert.throws(() =>
  archiveSeasonAwards(
    undefined,
    {
      ...state,
      results: [
        ...state.results,
        state.results[0],
      ],
    },
    "2027-11-16"
  )
);
pass("Duplicate award identifiers rejected");

assert.throws(() =>
  archiveSeasonAwards(
    undefined,
    state,
    "2027-02-30"
  )
);
pass("Invalid archive dates rejected");

assert.deepEqual(state, snapshot);
pass("Original awards state unchanged");

assert.equal(passed, 28);

console.log();
console.log("AWARDS HISTORY CHECKS: 28/28 PASS");
console.log("AWARDS HISTORY AND CAREER ACHIEVEMENTS: PASS");
