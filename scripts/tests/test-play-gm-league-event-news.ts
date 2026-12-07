import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMAwardResult,
  GMAllStarState,
  GMAwardsSeasonState,
} from "../../src/lib/play-gm/awardsTypes";

import {
  initializeLeagueNews,
} from "../../src/lib/play-gm/manageLeagueNews";

import {
  buildAwardNews,
  buildAllStarNews,
  buildCompetitiveEventNews,
  generateLeagueEventNews,
  type GMCompetitiveNewsEvent,
} from "../../src/lib/play-gm/generateLeagueEventNews";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2027-11-15";

const award: GMAwardResult = {
  id: "2027:AL:mvp:overall:1",
  season: 2027,
  league: "AL",
  awardType: "mvp",
  position: null,
  announcedDate: date,
  winnerPlayerId: 100,
  winnerPlayerName: "Test Player",
  winnerTeamId: 147,
  votingResults: [],
};

const allStar: GMAllStarState = {
  season: 2027,
  gameDate: "2027-07-15",
  hostTeamId: 121,
  status: "completed",
  selections: [
    {
      playerId: 100,
      playerName: "Test Player",
      teamId: 147,
      league: "AL",
      position: "OF",
      role: "starter",
      selectionMethod: "performance",
      selectionDate: "2027-07-07",
      status: "selected",
    },
    {
      playerId: 200,
      playerName: "NL Player",
      teamId: 121,
      league: "NL",
      position: "SS",
      role: "starter",
      selectionMethod: "performance",
      selectionDate: "2027-07-07",
      status: "selected",
    },
  ],
  result: {
    gameId: "all-star:2027",
    season: 2027,
    date: "2027-07-15",
    hostTeamId: 121,
    americanLeagueRuns: 5,
    nationalLeagueRuns: 3,
    winningLeague: "AL",
    innings: 9,
    mvpPlayerId: 100,
  },
};

const awards: GMAwardsSeasonState = {
  modelVersion: 1,
  season: 2027,
  initializedDate: "2027-03-25",
  status: "completed",
  candidates: [],
  results: [award],
  leagueLeaders: [],
  allStar,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2027-03-25",
  currentDate: "2027-03-25",
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
};

const initialized = initializeLeagueNews(
  universe
);

const draft: GMCompetitiveNewsEvent = {
  id: "2027:pick:1",
  season: 2027,
  date: "2027-07-12",
  category: "draft",
  headline: "First overall pick selected",
  summary: "New York selects an amateur prospect.",
  teamIds: [147],
  playerIds: [300],
};

const postseason: GMCompetitiveNewsEvent = {
  id: "2027:alcs",
  season: 2027,
  date: "2027-10-25",
  category: "postseason",
  headline: "Yankees win AL pennant",
  summary: "New York advances to the World Series.",
  teamIds: [147],
  playerIds: [],
};

const championship: GMCompetitiveNewsEvent = {
  id: "2027:world-series",
  season: 2027,
  date: "2027-11-01",
  category: "championship",
  headline: "Yankees win World Series",
  summary: "New York captures the 2027 championship.",
  teamIds: [147, 121],
  playerIds: [],
};

const awardArticle = buildAwardNews(award);

assert.equal(awardArticle.category, "award");
pass("Award news generated");

assert.equal(awardArticle.priority, "breaking");
pass("MVP assigned breaking priority");

assert.ok(
  awardArticle.headline.includes("Test Player") &&
  awardArticle.headline.includes("Most Valuable Player")
);
pass("Award winner and honor identified");

assert.equal(
  awardArticle.publishedDate,
  award.announcedDate
);
pass("Award announcement date preserved");

assert.deepEqual(
  awardArticle.playerIds,
  [100]
);
pass("Award player association");

assert.deepEqual(
  awardArticle.teamIds,
  [147]
);
pass("Award organization association");

assert.equal(
  buildAwardNews({
    ...award,
    awardType: "gold-glove",
    position: "CF",
  }).priority,
  "major"
);
pass("Positional award priority");

assert.ok(
  buildAwardNews({
    ...award,
    awardType: "silver-slugger",
    position: "OF",
  }).headline.includes("(OF)")
);
pass("Positional award details displayed");

const allStarArticles = buildAllStarNews(
  allStar
);

assert.equal(allStarArticles.length, 3);
pass("Both All-Star rosters and game reported");

assert.equal(
  allStarArticles.filter(
    row => row.headline.includes("roster announced")
  ).length,
  2
);
pass("Separate league roster announcements");

assert.ok(
  allStarArticles.some(
    row => row.summary.includes("AL 5, NL 3")
  )
);
pass("All-Star final score reported");

assert.ok(
  allStarArticles.some(
    row => row.summary.includes(
      "Test Player earns All-Star Game MVP"
    )
  )
);
pass("All-Star MVP reported");

assert.deepEqual(
  buildAllStarNews({
    ...allStar,
    status: "selection",
    result: null,
  }),
  []
);
pass("Unfinalized rosters not announced");

assert.equal(
  buildAllStarNews({
    ...allStar,
    status: "rosters-finalized",
    result: null,
  }).length,
  2
);
pass("Roster announcements precede game results");

assert.equal(
  buildCompetitiveEventNews(draft).category,
  "draft"
);
pass("Draft news supported");

assert.equal(
  buildCompetitiveEventNews(postseason).priority,
  "major"
);
pass("Postseason news supported");

assert.equal(
  buildCompetitiveEventNews(championship).priority,
  "breaking"
);
pass("Championship assigned breaking priority");

const populated: GMUniverse = {
  ...initialized,
  currentDate: date,
  awards,
};

const snapshot = structuredClone(populated);

const events = [
  draft,
  postseason,
  championship,
];

const generated = generateLeagueEventNews(
  populated,
  events
);

assert.equal(
  generated.leagueNews?.articles.length,
  7
);
pass("All league events generate news");

assert.equal(
  generated.leagueNews?.processedEventIds.length,
  7
);
pass("League events tracked for deduplication");

assert.deepEqual(
  generateLeagueEventNews(generated, events),
  generated
);
pass("Repeated generation idempotent");

assert.deepEqual(populated, snapshot);
pass("Original universe unchanged");

const archived = generateLeagueEventNews({
  ...generated,
  awards: undefined,
  awardsHistory: {
    modelVersion: 1,
    seasons: [{
      season: 2027,
      archivedDate: date,
      results: [award],
      leagueLeaders: [],
      allStar,
    }],
  },
}, events);

assert.equal(
  archived.leagueNews?.articles.length,
  7
);
pass("Archived awards do not duplicate news");

const future = generateLeagueEventNews(
  generated,
  [{
    ...draft,
    id: "future-pick",
    date: "2028-07-12",
    season: 2028,
  }]
);

assert.equal(
  future.leagueNews?.articles.length,
  7
);
pass("Future competitive event excluded");

const old = generateLeagueEventNews(
  generated,
  [{
    ...draft,
    id: "old-pick",
    date: "2026-07-12",
    season: 2026,
  }]
);

assert.equal(
  old.leagueNews?.articles.length,
  7
);
pass("Pre-initialization events excluded");

assert.throws(() =>
  buildCompetitiveEventNews({
    ...draft,
    id: "",
  })
);
pass("Missing event identifier rejected");

assert.throws(() =>
  buildCompetitiveEventNews({
    ...draft,
    headline: "",
  })
);
pass("Empty competitive headline rejected");

assert.deepEqual(
  buildCompetitiveEventNews({
    ...draft,
    teamIds: [147, 147],
    playerIds: [300, 300],
  }).teamIds,
  [147]
);
pass("Duplicate team associations normalized");

assert.ok(
  generated.leagueNews?.articles.every(
    row => row.source === "official"
  )
);
pass("Confirmed league events reported as official");

assert.equal(passed, 28);

console.log();
console.log("LEAGUE EVENT NEWS CHECKS: 28/28 PASS");
console.log("LEAGUE EVENT NEWS GENERATION: PASS");
