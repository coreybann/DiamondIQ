import assert from "node:assert/strict";
import { runAITeamOfferRound } from "../../src/lib/play-gm/runAITeamOfferRound";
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


const testUniverse = structuredClone(universe);

for (const id of [101, 102, 103, 104]) {
  testUniverse.players.push({
    ...testUniverse.players[0],
    id,
    name: `Test Free Agent ${id}`,
  });

  testUniverse.freeAgentCandidates!.push({
    ...testUniverse.freeAgentCandidates![0],
    playerId: id,
  });
}

const targets = [100, 101, 102, 103, 104].map(
  playerId => ({
    ...target,
    playerId,
    marketAnnualSalaryMillions: 5,
    marketYears: 1,
  })
);

const snapshot = structuredClone(testUniverse);

const round = runAITeamOfferRound(
  testUniverse, 111, 147, targets
);

assert.equal(round.submittedCount, 3);
assert.equal(round.universe.contractOffers?.length, 3);
console.log("Multiple AI offers submitted: PASS");

assert.equal(round.attemptedCount, 3);
console.log("Default offer limit enforced: PASS");

const firstTwoOffers = round.results.slice(0, 2);

const expectedReservation = Number(
  firstTwoOffers.reduce(
    (sum, result) =>
      sum + (result.offer?.annualSalaryMillions ?? 0),
    0
  ).toFixed(3)
);

assert.equal(
  round.results[2].approval?.reservedPayrollMillions,
  expectedReservation
);

assert.ok(
  round.results[1].financialFlexibility.financialFlexibilityScore <
  round.results[0].financialFlexibility.financialFlexibilityScore
);

assert.ok(
  round.results[1].proposal.annualSalaryMillions <
  round.results[0].proposal.annualSalaryMillions
);

console.log("Bidding adjusts to outstanding commitments: PASS");
console.log("Cumulative payroll reservations: PASS");

const nextRound = runAITeamOfferRound(
  round.universe, 111, 147, targets
);

assert.equal(nextRound.submittedCount, 2);
assert.equal(nextRound.skippedCount, 3);
assert.equal(nextRound.universe.contractOffers?.length, 5);
console.log("Existing pending offers skipped: PASS");

const duplicate = runAITeamOfferRound(
  testUniverse, 111, 147,
  [targets[0], targets[0], targets[1]]
);

assert.equal(duplicate.submittedCount, 2);
console.log("Duplicate targets protected: PASS");

const limited = runAITeamOfferRound(
  testUniverse, 111, 147, targets, 1
);

assert.equal(limited.submittedCount, 1);
console.log("Custom offer limit enforced: PASS");

const zero = runAITeamOfferRound(
  testUniverse, 111, 147, targets, 0
);

assert.equal(zero.submittedCount, 0);
console.log("Zero-offer round respected: PASS");

const unavailable = structuredClone(testUniverse);
unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const filtered = runAITeamOfferRound(
  unavailable, 111, 147, targets, 1
);

assert.equal(filtered.skippedCount, 1);
assert.equal(filtered.submittedCount, 1);
assert.equal(filtered.results[0].offer?.playerId, 101);
console.log("Unavailable targets skipped: PASS");

assert.throws(() =>
  runAITeamOfferRound(
    testUniverse, 147, 147, targets
  )
);
console.log("Human-controlled team protected: PASS");

assert.throws(() =>
  runAITeamOfferRound(
    testUniverse, 111, 147, targets, -1
  )
);
console.log("Invalid offer limit rejected: PASS");

assert.deepEqual(testUniverse, snapshot);
console.log("Original universe unchanged: PASS");

console.log("\nAI TEAM OFFER ROUND TESTS: PASS");
