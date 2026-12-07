import assert from "node:assert/strict";
import { evaluateAIOfferPreference } from "../../src/lib/play-gm/evaluateAIOfferPreference";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  currentDate: "2026-12-01",
  teams: [
    { id: 147, name: "New York Yankees" },
    { id: 111, name: "Boston Red Sox" },
  ],
  players: [{
    id: 100,
    name: "Test Free Agent",
    age: 28,
    organizationId: null,
    rosterStatus: "free-agent",
  }],
  contractOffers: [
    {
      id: "yankees-offer",
      playerId: 100,
      teamId: 147,
      years: 3,
      annualSalaryMillions: 20,
      totalValueMillions: 60,
      status: "pending",
      createdDate: "2026-12-01",
      resolvedDate: null,
    },
    {
      id: "red-sox-offer",
      playerId: 100,
      teamId: 111,
      years: 3,
      annualSalaryMillions: 21,
      totalValueMillions: 63,
      status: "pending",
      createdDate: "2026-12-01",
      resolvedDate: null,
    },
  ],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const context = new Map([
  [147, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
  [111, {
    playingTimeScore: 20,
    competitivenessScore: 20,
    familiarityScore: 20,
  }],
]);

const preferred = evaluateAIOfferPreference(
  universe, "yankees-offer", 3, 20, context
);

assert.equal(preferred.isPreferred, true);
assert.equal(preferred.rank, 1);
assert.equal(preferred.preferenceScoreGap, 0);

console.log("Preferred contract offer identified: PASS");

assert.ok(
  preferred.currentOffer.annualSalaryMillions <
  preferred.competingOffer!.annualSalaryMillions
);

console.log("Player preferences can outweigh higher salary: PASS");

const trailing = evaluateAIOfferPreference(
  universe, "red-sox-offer", 3, 20, context
);

assert.equal(trailing.isPreferred, false);
assert.equal(trailing.rank, 2);
assert.ok(trailing.preferenceScoreGap > 0);

console.log("Trailing contract offer identified: PASS");

assert.equal(
  trailing.preferredOffer.offerId,
  "yankees-offer"
);

assert.equal(
  trailing.competingOffer?.offerId,
  "yankees-offer"
);

console.log("Preferred competing offer identified: PASS");

assert.equal(
  trailing.preferenceScoreGap,
  Number(
    (
      trailing.preferredPreferenceScore -
      trailing.currentPreferenceScore
    ).toFixed(3)
  )
);

console.log("Preference score gap calculated correctly: PASS");

assert.equal(preferred.pendingOfferCount, 2);
assert.equal(preferred.hasCompetition, true);

console.log("Competing offer count validated: PASS");

const singleUniverse = {
  ...universe,
  contractOffers: universe.contractOffers?.filter(
    offer => offer.id === "yankees-offer"
  ),
};

const single = evaluateAIOfferPreference(
  singleUniverse, "yankees-offer", 3, 20, context
);

assert.equal(single.isPreferred, true);
assert.equal(single.hasCompetition, false);
assert.equal(single.competingOffer, null);
assert.equal(single.pendingOfferCount, 1);

console.log("Single contract offer handled correctly: PASS");

assert.throws(() =>
  evaluateAIOfferPreference(
    universe, "missing-offer", 3, 20, context
  )
);

console.log("Unknown contract offer rejected: PASS");

const resolvedUniverse: GMUniverse = {
  ...universe,
  contractOffers: universe.contractOffers?.map(
    offer => offer.id === "yankees-offer"
      ? {
          ...offer,
          status: "rejected",
          resolvedDate: universe.currentDate,
        }
      : offer
  ),
};

assert.throws(() =>
  evaluateAIOfferPreference(
    resolvedUniverse, "yankees-offer", 3, 20, context
  )
);

console.log("Resolved contract offer rejected: PASS");

assert.deepEqual(universe, before);

console.log("Original universe unchanged: PASS");

console.log("\nAI OFFER PREFERENCE TESTS: PASS");
