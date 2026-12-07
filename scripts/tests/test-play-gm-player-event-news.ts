import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMCareerMilestone,
  GMPlayerCareerHistory,
} from "../../src/lib/play-gm/playerCareerHistoryTypes";

import {
  initializeLeagueNews,
} from "../../src/lib/play-gm/manageLeagueNews";

import {
  buildPlayerHealthNews,
  buildCareerMilestoneNews,
  generatePlayerEventNews,
  type GMPlayerHealthNewsEvent,
} from "../../src/lib/play-gm/generatePlayerEventNews";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2027-07-01";

const debut: GMCareerMilestone = {
  id: "career:100:debut",
  date,
  season: 2027,
  category: "debut",
  description: "Made MLB debut.",
  value: null,
};

const milestone: GMCareerMilestone = {
  id: "career:100:batting:hits:1000",
  date,
  season: 2027,
  category: "statistical",
  description: "Recorded 1,000 career hits.",
  value: 1000,
};

const retirement: GMCareerMilestone = {
  id: "career:200:retirement",
  date,
  season: 2027,
  category: "retirement",
  description: "Retired from professional baseball.",
  value: null,
};

const achievement: GMCareerMilestone = {
  id: "career:100:award",
  date,
  season: 2027,
  category: "achievement",
  description: "AL Most Valuable Player",
  value: null,
};

const history: GMPlayerCareerHistory = {
  modelVersion: 1,
  initializedDate: "2027-03-25",
  lastUpdatedDate: date,
  players: [{
    identity: {
      playerId: 100,
      name: "Test Player",
      position: "OF",
      bats: "R",
      throws: "R",
    },
    firstTrackedDate: "2027-03-25",
    lastUpdatedDate: date,
    status: "active",
    debutDate: date,
    retirementDate: null,
    seasons: [],
    organizations: [{
      teamId: 147,
      joinedDate: "2027-03-25",
      departedDate: null,
      source: "simulated",
    }],
    transactions: [],
    contracts: [],
    earnings: [],
    milestones: [
      debut,
      milestone,
      achievement,
    ],
  }],
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: date,
  currentDate: date,
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
  playerCareerHistory: history,
};

const injury: GMPlayerHealthNewsEvent = {
  id: "injury:100:1",
  season: 2027,
  date,
  playerId: 100,
  teamId: 147,
  type: "injury",
  injuryName: "a hamstring strain",
  expectedRecoveryDays: 21,
};

const article = buildPlayerHealthNews(
  universe,
  injury
);

assert.equal(article.category, "injury");
pass("Injury news category");

assert.equal(article.source, "official");
pass("Injury news reported as official");

assert.ok(
  article.headline.includes("Test Player")
);
pass("Player identity recovered from career history");

assert.ok(
  article.summary.includes("hamstring strain")
);
pass("Injury details preserved");

assert.ok(
  article.summary.includes("21 days")
);
pass("Recovery estimate displayed");

assert.deepEqual(article.teamIds, [147]);
pass("Injury team association");

assert.deepEqual(article.playerIds, [100]);
pass("Injury player association");

assert.equal(article.priority, "notable");
pass("Standard injury priority");

assert.equal(
  buildPlayerHealthNews(
    universe,
    {...injury, expectedRecoveryDays: 90}
  ).priority,
  "major"
);
pass("Long-term injury priority");

assert.ok(
  !buildPlayerHealthNews(
    universe,
    {...injury, expectedRecoveryDays: null}
  ).summary.includes("Estimated recovery")
);
pass("Unknown recovery estimate not fabricated");

const recovery: GMPlayerHealthNewsEvent = {
  ...injury,
  id: "recovery:100:1",
  type: "recovery",
  expectedRecoveryDays: null,
};

const recoveryArticle = buildPlayerHealthNews(
  universe,
  recovery
);

assert.equal(
  recoveryArticle.category,
  "recovery"
);
pass("Recovery news category");

assert.ok(
  recoveryArticle.headline.includes("recovers")
);
pass("Recovery headline generated");

assert.notEqual(
  recoveryArticle.id,
  article.id
);
pass("Injury and recovery identifiers distinct");

assert.equal(
  buildCareerMilestoneNews(
    universe,
    100,
    debut
  )?.category,
  "mlb-debut"
);
pass("MLB debut news generated");

assert.equal(
  buildCareerMilestoneNews(
    universe,
    100,
    milestone
  )?.category,
  "milestone"
);
pass("Statistical milestone news generated");

assert.equal(
  buildCareerMilestoneNews(
    universe,
    200,
    retirement
  )?.category,
  "retirement"
);
pass("Retirement news generated");

assert.equal(
  buildCareerMilestoneNews(
    universe,
    100,
    achievement
  ),
  null
);
pass("Award news reserved for dedicated generator");

const snapshot = structuredClone(universe);

const generated = generatePlayerEventNews(
  universe,
  [injury, recovery]
);

assert.equal(
  generated.leagueNews?.articles.length,
  4
);
pass("Health and career news generated together");

assert.equal(
  generated.leagueNews?.processedEventIds.length,
  4
);
pass("Player events tracked for deduplication");

assert.deepEqual(
  generatePlayerEventNews(
    generated,
    [injury, recovery]
  ),
  generated
);
pass("Repeated generation idempotent");

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

const debutArticle =
  generated.leagueNews?.articles.find(
    row => row.category === "mlb-debut"
  );

assert.deepEqual(
  debutArticle?.teamIds,
  [147]
);
pass("Historical organization attribution");

const future = generatePlayerEventNews(
  generated,
  [{
    ...injury,
    id: "future-injury",
    date: "2027-07-02",
  }]
);

assert.equal(
  future.leagueNews?.articles.length,
  4
);
pass("Future health event excluded");

const initialized = initializeLeagueNews(
  universe
);

const old = generatePlayerEventNews(
  initialized,
  [{
    ...injury,
    id: "old-injury",
    date: "2027-06-01",
  }]
);

assert.equal(
  old.leagueNews?.articles.length,
  2
);
pass("Pre-initialization health event excluded");

assert.throws(() =>
  buildPlayerHealthNews(
    universe,
    {...injury, expectedRecoveryDays: -1}
  )
);
pass("Negative recovery estimate rejected");

assert.throws(() =>
  buildPlayerHealthNews(
    universe,
    {...injury, expectedRecoveryDays: 2.5}
  )
);
pass("Fractional recovery estimate rejected");

assert.throws(() =>
  buildPlayerHealthNews(
    universe,
    {...injury, id: ""}
  )
);
pass("Missing health event identifier rejected");

assert.throws(() =>
  buildPlayerHealthNews(
    universe,
    {...injury, playerId: -1}
  )
);
pass("Invalid player identifier rejected");

assert.equal(passed, 28);

console.log();
console.log("PLAYER EVENT NEWS CHECKS: 28/28 PASS");
console.log("PLAYER EVENT NEWS GENERATION: PASS");
