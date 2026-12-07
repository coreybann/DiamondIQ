import assert from "node:assert/strict";
import { buildAILeagueNegotiationPreferences } from "../../src/lib/play-gm/buildAILeagueNegotiationPreferences";

type PlayerMarkets = Parameters<
  typeof buildAILeagueNegotiationPreferences
>[0];

const contextByTeam = new Map(
  Array.from({ length: 30 }, (_, index) => [
    108 + index,
    {
      playingTimeScore: 60 + index,
      competitivenessScore: 70,
      familiarityScore: 50,
    },
  ] as const)
);

const markets = {
  markets: [
    {
      playerId: 100,
      marketYears: 3,
      contextByTeam,
    },
    {
      playerId: 200,
      marketYears: 5,
      contextByTeam,
    },
  ],
} as unknown as PlayerMarkets;

const before = structuredClone(markets);

const result = buildAILeagueNegotiationPreferences(
  markets
);

assert.equal(result.size, 2);

console.log("Player preference contexts generated: PASS");

assert.equal(result.get(100)?.marketYears, 3);
assert.equal(result.get(200)?.marketYears, 5);

console.log("Individual market contract lengths preserved: PASS");

assert.equal(
  result.get(100)?.contextByTeam.size,
  30
);

console.log("All 30 team preference contexts preserved: PASS");

assert.deepEqual(
  result.get(100)?.contextByTeam,
  contextByTeam
);

console.log("Team preference scores preserved: PASS");

assert.notEqual(
  result.get(100)?.contextByTeam,
  contextByTeam
);

assert.notEqual(
  result.get(100)?.contextByTeam,
  result.get(200)?.contextByTeam
);

console.log("Independent player context maps created: PASS");

assert.equal(result.has(999), false);

console.log("Missing player context handled: PASS");

const empty = buildAILeagueNegotiationPreferences({
  ...markets,
  markets: [],
});

assert.equal(empty.size, 0);

console.log("Empty player markets handled: PASS");

assert.throws(() =>
  buildAILeagueNegotiationPreferences({
    ...markets,
    markets: [
      markets.markets[0],
      markets.markets[0],
    ],
  })
);

console.log("Duplicate player contexts rejected: PASS");

for (const marketYears of [
  0, -1, 1.5, Infinity, NaN
]) {
  assert.throws(() =>
    buildAILeagueNegotiationPreferences({
      ...markets,
      markets: [{
        ...markets.markets[0],
        marketYears,
      }],
    })
  );
}

console.log("Invalid market contract lengths rejected: PASS");

assert.deepEqual(markets, before);

console.log("Original player markets unchanged: PASS");

console.log("\nLEAGUE NEGOTIATION PREFERENCE TESTS: PASS");
