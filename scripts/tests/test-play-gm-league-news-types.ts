import assert from "node:assert/strict";

import {
  GM_LEAGUE_NEWS_CATEGORIES,
  GM_LEAGUE_NEWS_PRIORITIES,
  GM_LEAGUE_RUMOR_STATUSES,
  createLeagueNewsState,
} from "../../src/lib/play-gm/leagueNewsTypes";

import type {
  GMLeagueNewsArticle,
  GMLeagueRumor,
  GMLeagueNewsState,
} from "../../src/lib/play-gm/leagueNewsTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const state = createLeagueNewsState(
  "2026-12-06"
);

assert.equal(state.modelVersion, 1);
pass("News model version initialized");

assert.equal(
  state.initializedDate,
  "2026-12-06"
);
pass("Initialization date preserved");

assert.equal(state.lastProcessedDate, null);
pass("Processing date initially unset");

assert.deepEqual(state.articles, []);
pass("News feed initially empty");

assert.deepEqual(state.rumors, []);
pass("Rumor feed initially empty");

assert.deepEqual(state.processedEventIds, []);
pass("Event deduplication storage initialized");

assert.deepEqual(state.readArticleIds, []);
pass("Read article tracking initialized");

assert.equal(
  GM_LEAGUE_NEWS_CATEGORIES.length,
  22
);
pass("All news categories available");

assert.equal(
  new Set(GM_LEAGUE_NEWS_CATEGORIES).size,
  22
);
pass("News categories unique");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("trade")
);
pass("Trade news supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("injury")
);
pass("Injury news supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("award")
);
pass("Award news supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("championship")
);
pass("Championship news supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("mlb-debut")
);
pass("MLB debut news supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes("trade-rumor")
);
pass("Trade rumors supported");

assert.ok(
  GM_LEAGUE_NEWS_CATEGORIES.includes(
    "free-agency-rumor"
  )
);
pass("Free agency rumors supported");

assert.deepEqual(
  [...GM_LEAGUE_NEWS_PRIORITIES],
  ["routine", "notable", "major", "breaking"]
);
pass("News priority levels available");

assert.deepEqual(
  [...GM_LEAGUE_RUMOR_STATUSES],
  ["active", "confirmed", "denied", "expired"]
);
pass("Rumor lifecycle statuses available");

const article: GMLeagueNewsArticle = {
  id: "news:trade:example",
  season: 2027,
  publishedDate: "2026-12-06",
  category: "trade",
  priority: "major",
  source: "official",
  headline: "Yankees complete trade",
  summary: "New York completes a roster transaction.",
  teamIds: [147, 121],
  playerIds: [100, 200],
  relatedEventId: "trade:example",
};

assert.equal(article.source, "official");
pass("Official transaction reporting supported");

assert.equal(article.teamIds.length, 2);
pass("Multiple team associations supported");

assert.equal(article.playerIds.length, 2);
pass("Multiple player associations supported");

const rumor: GMLeagueRumor = {
  id: "rumor:example",
  season: 2027,
  createdDate: "2026-12-06",
  updatedDate: "2026-12-06",
  expirationDate: "2026-12-13",
  category: "trade-rumor",
  status: "active",
  playerId: 100,
  currentTeamId: 147,
  interestedTeamIds: [121, 111],
  credibility: 65,
  relatedEventId: null,
  resolvedDate: null,
};

assert.equal(rumor.status, "active");
pass("Active rumor record supported");

assert.equal(rumor.interestedTeamIds.length, 2);
pass("Multiple interested organizations supported");

assert.equal(rumor.credibility, 65);
pass("Rumor credibility field supported");

const populated: GMLeagueNewsState = {
  ...state,
  articles: [article],
  rumors: [rumor],
  processedEventIds: ["trade:example"],
  readArticleIds: [article.id],
};

assert.deepEqual(
  JSON.parse(JSON.stringify(populated)),
  populated
);
pass("News state supports save serialization");

const independent = createLeagueNewsState(
  "2026-12-06"
);

populated.articles.push({
  ...article,
  id: "news:second",
});

assert.equal(independent.articles.length, 0);
pass("Independent franchise news states");

assert.throws(() =>
  createLeagueNewsState("invalid")
);
pass("Invalid initialization date rejected");

assert.throws(() =>
  createLeagueNewsState("2027-02-30")
);
pass("Impossible calendar date rejected");

assert.throws(() =>
  createLeagueNewsState(
    "2026-12-06T12:00:00Z"
  )
);
pass("Non-calendar date rejected");

assert.equal(passed, 29);

console.log();
console.log("LEAGUE NEWS TYPE CHECKS: 29/29 PASS");
console.log("LEAGUE NEWS DATA TYPES: PASS");
