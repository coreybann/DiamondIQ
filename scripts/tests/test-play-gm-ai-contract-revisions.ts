import { reviseAIContractOffer } from "../../src/lib/play-gm/reviseAIContractOffer";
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

const input = {
  years: 3,
  annualSalaryMillions: 22,
  projectedWar: 5,
  needScore: 95,
};

const approved = reviseAIContractOffer(
  initial.universe, 111, initial.offer.id, input
);

assert.equal(approved.revised, true);
assert.equal(approved.offer.annualSalaryMillions, 22);
assert.equal(approved.offer.totalValueMillions, 66);
assert.equal(approved.approval?.decision, "approved");

console.log("Ownership-approved revision: PASS");

assert.equal(approved.offer.id, initial.offer.id);
assert.equal(approved.universe.contractOffers?.length, 1);
assert.equal(approved.approval?.reservedPayrollMillions, 0);

console.log("Existing commitment not double-counted: PASS");

const denied = reviseAIContractOffer(
  initial.universe, 111, initial.offer.id,
  {
    ...input,
    annualSalaryMillions: 60,
    projectedWar: 0.5,
    needScore: 10,
  }
);

assert.equal(denied.revised, false);
assert.equal(denied.approval?.decision, "denied");
assert.deepEqual(denied.offer, initial.offer);
assert.deepEqual(denied.universe, original);

console.log("Denied revision preserves original offer: PASS");

const reduced = reviseAIContractOffer(
  initial.universe, 111, initial.offer.id,
  {
    ...input,
    annualSalaryMillions: 15,
  }
);

assert.equal(reduced.revised, false);
assert.deepEqual(reduced.offer, initial.offer);

console.log("Reduced offer rejected: PASS");

const unchanged = reviseAIContractOffer(
  initial.universe, 111, initial.offer.id,
  {
    ...input,
    years: initial.offer.years,
    annualSalaryMillions: initial.offer.annualSalaryMillions,
  }
);

assert.equal(unchanged.revised, false);

console.log("Unchanged offer rejected: PASS");

assert.throws(() =>
  reviseAIContractOffer(
    initial.universe, 147, initial.offer!.id, input
  )
);

console.log("Human-controlled offer protected: PASS");

const unavailable = structuredClone(initial.universe);

unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const blocked = reviseAIContractOffer(
  unavailable, 111, initial.offer.id, input
);

assert.equal(blocked.revised, false);
assert.deepEqual(blocked.offer, initial.offer);

console.log("Unavailable player protected: PASS");

const resolved = structuredClone(initial.universe);
resolved.contractOffers![0].status = "rejected";

assert.throws(() =>
  reviseAIContractOffer(
    resolved, 111, initial.offer!.id, input
  )
);

console.log("Resolved offer protected: PASS");

assert.deepEqual(initial.universe, original);
assert.deepEqual(universe, before);

console.log("Original universes unchanged: PASS");

console.log("\nAI CONTRACT REVISION TESTS: PASS");
