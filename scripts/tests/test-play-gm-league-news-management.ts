import assert from "node:assert/strict";

import {
  createLeagueNewsState,
  type GMLeagueNewsArticle,
} from "../../src/lib/play-gm/leagueNewsTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
  getLeagueNewsArticles,
  markLeagueNewsArticleRead,
  markAllLeagueNewsRead,
  countUnreadLeagueNews,
} from "../../src/lib/play-gm/manageLeagueNews";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2026-12-06";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: date,
  currentDate: date,
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
};

const initialized = initializeLeagueNews(universe);

assert.ok(initialized.leagueNews);
pass("Existing save news initialized");

assert.equal(universe.leagueNews, undefined);
pass("Original universe unchanged");

assert.equal(
  initializeLeagueNews(initialized),
  initialized
);
pass("News initialization idempotent");

const state = createLeagueNewsState(date);

const article: GMLeagueNewsArticle = {
  id: "news:trade:1",
  season: 2027,
  publishedDate: date,
  category: "trade",
  priority: "major",
  source: "official",
  headline: "Yankees complete trade",
  summary: "New York acquires a starting pitcher.",
  teamIds: [147, 121],
  playerIds: [100, 200],
  relatedEventId: "trade:1",
};

const first = publishLeagueNews(
  state,
  article,
  date
);

assert.equal(first.articles.length, 1);
pass("Valid news article published");

assert.deepEqual(
  first.processedEventIds,
  ["trade:1"]
);
pass("Related event tracked");

assert.equal(state.articles.length, 0);
pass("Original news state unchanged");

assert.equal(
  publishLeagueNews(first, article, date),
  first
);
pass("Repeated publication idempotent");

assert.equal(
  publishLeagueNews(
    first,
    {...article, id: "news:duplicate"},
    date
  ),
  first
);
pass("Duplicate event publication prevented");

assert.throws(() =>
  publishLeagueNews(
    first,
    {...article, headline: "Changed headline"},
    date
  )
);
pass("Published article overwrite rejected");

const rumor: GMLeagueNewsArticle = {
  ...article,
  id: "news:rumor:1",
  category: "trade-rumor",
  priority: "notable",
  source: "rumor",
  headline: "Boston reportedly interested",
  summary: "A potential trade is being discussed.",
  teamIds: [111],
  playerIds: [300],
  relatedEventId: "rumor:1",
};

const second = publishLeagueNews(
  first,
  rumor,
  date
);

assert.equal(second.articles.length, 2);
pass("Unconfirmed rumor publication supported");

assert.equal(
  second.articles[0].id,
  article.id
);
pass("Same-day news ordered by priority");

const newer: GMLeagueNewsArticle = {
  ...article,
  id: "news:signing:1",
  publishedDate: "2026-12-07",
  category: "free-agent-signing",
  priority: "routine",
  headline: "New York signs reliever",
  relatedEventId: "signing:1",
};

const feed = publishLeagueNews(
  second,
  newer,
  "2026-12-07"
);

assert.equal(feed.articles[0].id, newer.id);
pass("Newest articles displayed first");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {teamId: 147}
  ).length,
  2
);
pass("Team filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {playerId: 300}
  ).length,
  1
);
pass("Player filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {category: "trade"}
  ).length,
  1
);
pass("Category filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {priority: "major"}
  ).length,
  1
);
pass("Priority filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {source: "rumor"}
  ).length,
  1
);
pass("Official and rumor filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {season: 2028}
  ).length,
  0
);
pass("Season filtering");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {search: "YANKEES"}
  ).length,
  1
);
pass("Case-insensitive news search");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {teamId: 147, category: "trade"}
  ).length,
  1
);
pass("Combined news filters");

assert.equal(
  getLeagueNewsArticles(
    feed,
    {limit: 1}
  ).length,
  1
);
pass("News result limit");

assert.equal(countUnreadLeagueNews(feed), 3);
pass("Unread article count");

const read = markLeagueNewsArticleRead(
  feed,
  article.id
);

assert.equal(countUnreadLeagueNews(read), 2);
pass("Individual article marked read");

assert.equal(
  markLeagueNewsArticleRead(read, article.id),
  read
);
pass("Repeated read operation idempotent");

assert.equal(
  getLeagueNewsArticles(
    read,
    {unreadOnly: true}
  ).length,
  2
);
pass("Unread article filtering");

assert.equal(
  countUnreadLeagueNews(
    markAllLeagueNewsRead(read)
  ),
  0
);
pass("Mark all articles read");

assert.equal(countUnreadLeagueNews(feed), 3);
pass("Original read state unchanged");

assert.throws(() =>
  markLeagueNewsArticleRead(
    feed,
    "missing"
  )
);
pass("Unknown article read rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    {...article, headline: ""},
    date
  )
);
pass("Empty headline rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    newer,
    date
  )
);
pass("Future publication rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    {
      ...article,
      publishedDate: "2026-02-30",
    },
    date
  )
);
pass("Invalid publication date rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    {...article, teamIds: [147, 147]},
    date
  )
);
pass("Duplicate team associations rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    {...article, playerIds: [-1]},
    date
  )
);
pass("Invalid player association rejected");

assert.throws(() =>
  publishLeagueNews(
    state,
    {...rumor, source: "official"},
    date
  )
);
pass("Rumor cannot be reported as official");

assert.throws(() =>
  getLeagueNewsArticles(
    feed,
    {limit: -1}
  )
);
pass("Invalid result limit rejected");

const retrieved = getLeagueNewsArticles(feed);

retrieved[0].headline = "Modified";

assert.notEqual(
  feed.articles[0].headline,
  "Modified"
);
pass("Retrieved articles isolated from saved state");

assert.equal(passed, 36);

console.log();
console.log("NEWS MANAGEMENT CHECKS: 36/36 PASS");
console.log("LEAGUE NEWS MANAGEMENT: PASS");
