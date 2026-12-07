import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  generateFreeAgencyRumors,
  buildFreeAgencyRumorArticle,
  type GMFreeAgencyRumorInterest,
} from "../../src/lib/play-gm/generateFreeAgencyRumors";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2026-12-06";

const player: GMPlayer = {
  id: 100,
  name: "Test Free Agent",
  age: 29,
  position: "OF",
  bats: "R",
  throws: "R",
  organizationId: null,
  rosterStatus: "free-agent",
  onFortyMan: false,
  onActiveRoster: false,
  salaryMillions: null,
  salaryType: "unknown",
  contractStatus: "free-agent",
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

const interest: GMFreeAgencyRumorInterest = {
  playerId: 100,
  interestedTeamId: 147,
  interestScore: 85,
  relatedEventId: "offer:1",
};

const snapshot = structuredClone(universe);

const generated = generateFreeAgencyRumors(
  universe,
  [interest]
);

const state = generated.leagueNews!;
const rumor = state.rumors[0];
const article = state.articles[0];

assert.equal(state.rumors.length, 1);
pass("Free agency rumor generated");

assert.equal(state.articles.length, 1);
pass("Associated news article published");

assert.equal(
  rumor.category,
  "free-agency-rumor"
);
pass("Free agency rumor category");

assert.equal(rumor.status, "active");
pass("Rumor initially active");

assert.equal(rumor.playerId, 100);
pass("Free agent association preserved");

assert.equal(rumor.currentTeamId, null);
pass("Free agent has no current organization");

assert.deepEqual(
  rumor.interestedTeamIds,
  [147]
);
pass("Interested organization preserved");

assert.equal(
  rumor.relatedEventId,
  "offer:1"
);
pass("Underlying contract interest linked");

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
    "No agreement has been confirmed."
  )
);
pass("Unconfirmed agreement status communicated");

assert.ok(
  article.summary.includes("New York Yankees")
);
pass("Interested organization identified");

assert.ok(
  article.headline.includes("Test Free Agent")
);
pass("Free agent identified in headline");

assert.deepEqual(article.playerIds, [100]);
pass("News player association");

assert.deepEqual(article.teamIds, [147]);
pass("News organization association");

assert.deepEqual(
  generateFreeAgencyRumors(
    generated,
    [interest]
  ),
  generated
);
pass("Repeated rumor generation idempotent");

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

const multiple = generateFreeAgencyRumors(
  universe,
  [
    interest,
    {
      ...interest,
      interestedTeamId: 121,
      interestScore: 90,
    },
    {
      ...interest,
      interestedTeamId: 111,
      interestScore: 75,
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
pass("Competing organizations grouped");

assert.deepEqual(
  multiple.leagueNews?.rumors[0]
    .interestedTeamIds,
  [121, 147, 111]
);
pass("Interested organizations ranked and deduplicated");

assert.equal(
  multiple.leagueNews?.rumors[0]
    .credibility,
  87
);
pass("Competing interest increases credibility");

assert.equal(
  multiple.leagueNews?.articles[0]
    .priority,
  "major"
);
pass("High-credibility rumor receives major priority");

for (const record of [
  {...interest, interestScore: 40},
  {...interest, interestedTeamId: 999},
  {...interest, playerId: 999},
]) {
  assert.equal(
    generateFreeAgencyRumors(
      universe,
      [record]
    ).leagueNews?.rumors.length,
    0
  );
}
pass("Weak and invalid interests excluded");

const signed: GMUniverse = {
  ...universe,
  players: [{
    ...player,
    organizationId: 147,
    rosterStatus: "40-man",
    onFortyMan: true,
  }],
};

assert.equal(
  generateFreeAgencyRumors(
    signed,
    [interest]
  ).leagueNews?.rumors.length,
  0
);
pass("Signed players excluded from free agency rumors");

assert.equal(
  generateFreeAgencyRumors(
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
    generateFreeAgencyRumors(
      universe,
      [{
        ...interest,
        interestScore: score,
      }]
    )
  );
}
pass("Invalid interest scores rejected");

const nextDay = generateFreeAgencyRumors(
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

assert.throws(() =>
  buildFreeAgencyRumorArticle(
    universe,
    {
      ...rumor,
      category: "trade-rumor",
    }
  )
);
pass("Incorrect rumor category rejected");

assert.throws(() =>
  buildFreeAgencyRumorArticle(
    universe,
    {
      ...rumor,
      interestedTeamIds: [],
    }
  )
);
pass("Rumor without interested organizations rejected");

assert.equal(
  generateFreeAgencyRumors(
    universe,
    [{
      ...interest,
      interestScore: 55,
    }]
  ).leagueNews?.rumors.length,
  1
);
pass("Minimum interest threshold supported");

assert.equal(passed, 33);

console.log();
console.log("FREE AGENCY RUMOR CHECKS: 33/33 PASS");
console.log("FREE AGENCY RUMOR GENERATION: PASS");
