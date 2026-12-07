import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  generateTradeRumors,
  type GMTradeRumorInterest,
} from "../../src/lib/play-gm/generateTradeRumors";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2026-12-06";

const player: GMPlayer = {
  id: 100,
  name: "Test Player",
  age: 28,
  position: "OF",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "active",
  onFortyMan: true,
  onActiveRoster: true,
  salaryMillions: 10,
  salaryType: "simulated",
  contractStatus: "under-contract",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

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
      playerIds: [100],
      payrollMillions: 10,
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
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    },
  ],
  players: [player],
  transactions: [],
};

const interest: GMTradeRumorInterest = {
  playerId: 100,
  interestedTeamId: 121,
  interestScore: 85,
  relatedEventId: "negotiation:1",
};

const snapshot = structuredClone(universe);

const generated = generateTradeRumors(
  universe,
  [interest]
);

const state = generated.leagueNews!;
const rumor = state.rumors[0];
const article = state.articles[0];

assert.equal(state.rumors.length, 1);
pass("Trade rumor generated");

assert.equal(state.articles.length, 1);
pass("Associated news article published");

assert.equal(rumor.category, "trade-rumor");
pass("Trade rumor category");

assert.equal(rumor.status, "active");
pass("Rumor initially active");

assert.equal(rumor.playerId, 100);
pass("Rumor player association");

assert.equal(rumor.currentTeamId, 147);
pass("Current organization preserved");

assert.deepEqual(
  rumor.interestedTeamIds,
  [121]
);
pass("Interested organization preserved");

assert.equal(
  rumor.relatedEventId,
  "negotiation:1"
);
pass("Underlying interest event linked");

assert.equal(rumor.season, 2027);
pass("Franchise season preserved");

assert.equal(rumor.createdDate, date);
pass("Rumor creation date preserved");

assert.equal(
  rumor.expirationDate,
  "2026-12-13"
);
pass("Seven-day expiration calculated");

assert.equal(rumor.resolvedDate, null);
pass("New rumor remains unresolved");

assert.equal(rumor.credibility, 73);
pass("Credibility calculated from interest");

assert.equal(article.source, "rumor");
pass("Rumor distinguished from official news");

assert.ok(
  article.summary.includes(
    "No trade has been confirmed."
  )
);
pass("Unconfirmed status communicated");

assert.ok(
  article.summary.includes("New York Mets") &&
  article.summary.includes("New York Yankees")
);
pass("Interested and current teams identified");

assert.ok(
  article.headline.includes("Test Player")
);
pass("Player identified in headline");

assert.deepEqual(
  article.playerIds,
  [100]
);
pass("News player association");

assert.deepEqual(
  article.teamIds,
  [147, 121]
);
pass("News team associations");

assert.deepEqual(
  generateTradeRumors(
    generated,
    [interest]
  ),
  generated
);
pass("Repeated rumor generation idempotent");

assert.deepEqual(
  universe,
  snapshot
);
pass("Original universe unchanged");

const multiple = generateTradeRumors(
  universe,
  [
    interest,
    {
      ...interest,
      interestedTeamId: 111,
      interestScore: 90,
    },
    {
      ...interest,
      interestScore: 60,
    },
  ]
);

assert.equal(
  multiple.leagueNews?.rumors.length,
  1
);
pass("Multiple interested teams grouped");

assert.deepEqual(
  multiple.leagueNews?.rumors[0]
    .interestedTeamIds,
  [111, 121]
);
pass("Interested teams ranked and deduplicated");

assert.equal(
  multiple.leagueNews?.rumors[0]
    .credibility,
  82
);
pass("Multiple-team credibility calculated");

assert.equal(
  multiple.leagueNews?.articles[0]
    .priority,
  "major"
);
pass("High-credibility rumor receives major priority");

const ignored = [
  {
    ...interest,
    interestScore: 40,
  },
  {
    ...interest,
    interestedTeamId: 147,
  },
  {
    ...interest,
    interestedTeamId: 999,
  },
  {
    ...interest,
    playerId: 999,
  },
];

for (const record of ignored) {
  assert.equal(
    generateTradeRumors(
      universe,
      [record]
    ).leagueNews?.rumors.length,
    0
  );
}

pass("Weak and invalid trade interests excluded");

const freeAgent: GMUniverse = {
  ...universe,
  players: [{
    ...player,
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
  }],
};

assert.equal(
  generateTradeRumors(
    freeAgent,
    [interest]
  ).leagueNews?.rumors.length,
  0
);
pass("Free agents excluded from trade rumors");

assert.equal(
  generateTradeRumors(
    universe,
    []
  ).leagueNews?.articles.length,
  0
);
pass("No unsupported rumors invented");

for (
  const score of [-1, 101, NaN, Infinity]
) {
  assert.throws(() =>
    generateTradeRumors(
      universe,
      [{
        ...interest,
        interestScore: score,
      }]
    )
  );
}

pass("Invalid credibility inputs rejected");

const nextDay = generateTradeRumors(
  {
    ...generated,
    currentDate: "2026-12-07",
  },
  [interest]
);

assert.equal(
  nextDay.leagueNews?.rumors.length,
  1
);
pass("Active rumor prevents daily duplication");

assert.equal(passed, 30);

console.log();
console.log("TRADE RUMOR CHECKS: 30/30 PASS");
console.log("TRADE RUMOR GENERATION: PASS");
