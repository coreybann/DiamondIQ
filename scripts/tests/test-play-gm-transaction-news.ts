import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  classifyTransactionNews,
  buildTransactionNewsArticle,
  generateTransactionNews,
} from "../../src/lib/play-gm/generateTransactionNews";

import {
  initializeLeagueNews,
} from "../../src/lib/play-gm/manageLeagueNews";

type Transaction =
  GMUniverse["transactions"][number];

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
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    },
    {
      id: 121,
      name: "New York Mets",
      abbreviation: "NYM",
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    },
  ],
  players: [],
  transactions: [],
};

function transaction(
  id: string,
  type: Transaction["type"],
  description: string,
  playerIds: number[] = [100]
): Transaction {
  return {
    id,
    date,
    type,
    teamIds: [147, 121],
    playerIds,
    description,
  };
}

const trade = transaction(
  "trade-1",
  "trade",
  "New York Yankees and New York Mets completed a trade.",
  [100, 200]
);

const signing = transaction(
  "signing-1",
  "signing",
  "Signed player to a major league contract."
);

const minor = transaction(
  "minor-1",
  "signing",
  "Signed player to a minor league contract."
);

const extension = transaction(
  "extension-1",
  "signing",
  "Signed player to a contract extension."
);

const international = transaction(
  "international-1",
  "signing",
  "Signed an international amateur prospect."
);

const release = transaction(
  "release-1",
  "release",
  "Released player."
);

const waiver = transaction(
  "waiver-1",
  "roster-move",
  "Claimed player off waivers."
);

const promotion = transaction(
  "promotion-1",
  "roster-move",
  "Promoted player to the active roster."
);

const ruleFive = transaction(
  "rule-five-1",
  "roster-move",
  "Selected player in the Rule 5 Draft."
);

const roster = transaction(
  "roster-1",
  "roster-move",
  "Optioned player to Triple-A."
);

const classifications = [
  [trade, "trade"],
  [signing, "free-agent-signing"],
  [minor, "minor-league-signing"],
  [extension, "contract-extension"],
  [international, "international-signing"],
  [release, "release"],
  [waiver, "waiver"],
  [promotion, "promotion"],
  [ruleFive, "rule-five"],
  [roster, "roster-move"],
] as const;

for (const [record, category] of classifications) {
  assert.equal(
    classifyTransactionNews(record),
    category
  );

  pass(category + " classification");
}

const article = buildTransactionNewsArticle(
  universe,
  trade
);

assert.equal(
  article.id,
  "news:transaction:trade-1"
);
pass("Stable transaction article identifier");

assert.equal(
  article.relatedEventId,
  "transaction:trade-1"
);
pass("Original transaction linked");

assert.equal(article.source, "official");
pass("Completed transactions reported as official");

assert.equal(article.season, 2027);
pass("Franchise season attribution preserved");

assert.equal(article.publishedDate, date);
pass("Transaction date preserved");

assert.ok(
  article.headline.includes("New York Yankees") &&
  article.headline.includes("New York Mets")
);
pass("Trade headline identifies both organizations");

assert.equal(
  article.summary,
  trade.description
);
pass("Original transaction details preserved");

assert.deepEqual(
  article.playerIds,
  [100, 200]
);
pass("Involved players associated");

assert.deepEqual(
  article.teamIds,
  [147, 121]
);
pass("Involved teams associated");

assert.equal(article.priority, "major");
pass("Trade assigned major priority");

assert.equal(
  buildTransactionNewsArticle(
    universe,
    {...trade, playerIds: [100, 200, 300, 400]}
  ).priority,
  "breaking"
);
pass("Large trade assigned breaking priority");

assert.equal(
  buildTransactionNewsArticle(
    universe,
    roster
  ).priority,
  "routine"
);
pass("Routine roster move priority");

assert.equal(
  buildTransactionNewsArticle(
    universe,
    promotion
  ).priority,
  "notable"
);
pass("Promotion assigned notable priority");

const records = classifications.map(
  ([record]) => record
);

const populated: GMUniverse = {
  ...universe,
  transactions: records,
};

const snapshot = structuredClone(populated);

const generated = generateTransactionNews(
  populated
);

assert.equal(
  generated.leagueNews?.articles.length,
  10
);
pass("All completed transactions generate news");

assert.equal(
  generated.leagueNews?.processedEventIds.length,
  10
);
pass("All transaction events tracked");

assert.deepEqual(
  generateTransactionNews(generated),
  generated
);
pass("Repeated generation prevents duplicates");

assert.deepEqual(populated, snapshot);
pass("Original franchise universe unchanged");

const future = {
  ...trade,
  id: "future-trade",
  date: "2026-12-07",
};

const futureUniverse = generateTransactionNews({
  ...generated,
  transactions: [...records, future],
});

assert.equal(
  futureUniverse.leagueNews?.articles.length,
  10
);
pass("Future transaction not published");

const advanced = generateTransactionNews({
  ...futureUniverse,
  currentDate: "2026-12-07",
});

assert.equal(
  advanced.leagueNews?.articles.length,
  11
);
pass("Transaction published when date reached");

assert.equal(
  advanced.leagueNews?.articles[0].publishedDate,
  "2026-12-07"
);
pass("New transaction appears first");

const old = {
  ...trade,
  id: "old-trade",
  date: "2026-12-01",
};

const existingSave = generateTransactionNews({
  ...initializeLeagueNews(universe),
  transactions: [old],
});

assert.equal(
  existingSave.leagueNews?.articles.length,
  0
);
pass("Pre-initialization transaction excluded");

const deduplicated = buildTransactionNewsArticle(
  universe,
  {
    ...trade,
    teamIds: [147, 147, 121],
    playerIds: [100, 100, 200],
  }
);

assert.deepEqual(
  deduplicated.teamIds,
  [147, 121]
);

assert.deepEqual(
  deduplicated.playerIds,
  [100, 200]
);
pass("Duplicate transaction associations normalized");

assert.throws(() =>
  buildTransactionNewsArticle(
    universe,
    {...trade, id: ""}
  )
);
pass("Missing transaction identifier rejected");

assert.throws(() =>
  buildTransactionNewsArticle(
    universe,
    {...trade, description: ""}
  )
);
pass("Missing transaction description rejected");

assert.equal(passed, 34);

console.log();
console.log("TRANSACTION NEWS CHECKS: 34/34 PASS");
console.log("TRANSACTION NEWS GENERATION: PASS");
