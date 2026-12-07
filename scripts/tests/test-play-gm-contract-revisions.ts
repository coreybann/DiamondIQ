import { reviseContractOffer } from "../../src/lib/play-gm/reviseContractOffer";
import assert from "node:assert/strict";
import { submitRankedAIContractOffer } from "../../src/lib/play-gm/submitRankedAIContractOffer";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  schemaVersion: 1,
  initializedAt: "2026-11-30T00:00:00Z",
  startingDate: "2026-11-30",
  currentDate: "2026-11-30",
  season: 2027,
  transactions: [],
  contractOffers: [],
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 290,
    payrollKnown: true,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 300,
      targetPayrollMillions: 303.15,
      flexiblePayrollMillions: 333.46,
      exceptionalPayrollMillions: 363.78,
    },
  }, {
    id: 111,
    name: "Boston Red Sox",
    abbreviation: "BOS",
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: true,
  }],
  players: [{
    id: 100,
    name: "Test Free Agent",
    age: 28,
    position: "SP",
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Free Agent",
  }],
  freeAgentCandidates: [{
    playerId: 100,
    playerName: "Test Free Agent",
    availability: "available",
    evidence: [],
  }],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const target = {
  playerId: 100,
  marketAnnualSalaryMillions: 20,
  marketYears: 3,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


const initial = submitRankedAIContractOffer(
  universe, 111, 147, target
);

assert.ok(initial.offer);

const original = structuredClone(initial.universe);

const revised = reviseContractOffer(
  initial.universe,
  initial.offer.id,
  4,
  22
);

assert.equal(revised.offer.years, 4);
assert.equal(revised.offer.annualSalaryMillions, 22);
assert.equal(revised.offer.totalValueMillions, 88);

console.log("Contract terms revised: PASS");

assert.equal(revised.offer.id, initial.offer.id);
assert.equal(revised.offer.teamId, initial.offer.teamId);
assert.equal(revised.offer.playerId, initial.offer.playerId);
assert.equal(revised.offer.createdDate, initial.offer.createdDate);
assert.equal(revised.offer.status, "pending");

console.log("Original offer identity preserved: PASS");

assert.equal(revised.universe.contractOffers?.length, 1);

console.log("Duplicate offer creation prevented: PASS");

assert.throws(() =>
  reviseContractOffer(initial.universe, "missing", 4, 22)
);

console.log("Missing offer rejected: PASS");

assert.throws(() =>
  reviseContractOffer(initial.universe, initial.offer!.id, 16, 22)
);

assert.throws(() =>
  reviseContractOffer(initial.universe, initial.offer!.id, 4, -1)
);

console.log("Invalid contract revisions rejected: PASS");

const resolved = structuredClone(initial.universe);

resolved.contractOffers![0].status = "rejected";

assert.throws(() =>
  reviseContractOffer(resolved, initial.offer!.id, 4, 22)
);

console.log("Resolved offer protected: PASS");

const duplicate = structuredClone(initial.universe);

duplicate.contractOffers!.push({
  ...duplicate.contractOffers![0],
  id: "duplicate-offer",
});

assert.throws(() =>
  reviseContractOffer(duplicate, initial.offer!.id, 4, 22)
);

console.log("Existing duplicate offers rejected: PASS");

const unavailable = structuredClone(initial.universe);

unavailable.freeAgentCandidates![0].availability =
  "under-contract";

assert.throws(() =>
  reviseContractOffer(unavailable, initial.offer!.id, 4, 22)
);

console.log("Unavailable player protected: PASS");

assert.deepEqual(initial.universe, original);
assert.deepEqual(universe, before);

console.log("Original universes unchanged: PASS");

console.log("\nCONTRACT OFFER REVISION TESTS: PASS");
