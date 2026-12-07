import { reviseAIContractForPlayerDemand } from "../../src/lib/play-gm/reviseAIContractForPlayerDemand";
import { submitContractOffer } from "../../src/lib/play-gm/submitContractOffer";

import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { evaluateAIPlayerContractDemand } from "../../src/lib/play-gm/evaluateAIPlayerContractDemand";
import { evaluateAIContractDemandOwnership } from "../../src/lib/play-gm/evaluateAIContractDemandOwnership";
import { evaluatePlayerContractDecision } from "../../src/lib/play-gm/evaluatePlayerContractDecision";
import { evaluatePlayerContractPreference } from "../../src/lib/play-gm/evaluatePlayerContractPreference";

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

const currentPreference = {
  playerId: 100,
  age: 28,
  years: 3,
  annualSalaryMillions: 20,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  playingTimeScore: 75,
  competitivenessScore: 75,
  familiarityScore: 50,
};

const decision = evaluatePlayerContractDecision({
  playerId: 100,
  age: 28,
  marketAnnualSalaryMillions: 20,
  negotiationStartDate: "2026-11-14",
  currentDate: "2026-12-29",
  preferredOfferScore:
    evaluatePlayerContractPreference(
      currentPreference
    ).overallScore,
});

assert.equal(decision.decision, "negotiate");

const demandEvaluation =
  evaluateAIPlayerContractDemand({
    decision,
    currentPreference,
    maximumAnnualSalaryMillions: 30,
  });

assert.equal(demandEvaluation.shouldCounter, true);

const input = {
  demandEvaluation,
  projectedWar: 5,
  needScore: 95,
};


const submitted = submitContractOffer(
  universe, 100, 147, 3, 20
);

const readyUniverse = {
  ...submitted.universe,
  currentDate: "2026-12-29",
};

const beforeRevision = structuredClone(readyUniverse);

const revisionInput = {
  decision,
  currentPreference,
  maximumAnnualSalaryMillions: 30,
  projectedWar: 5,
  needScore: 95,
};

const revised = reviseAIContractForPlayerDemand(
  readyUniverse,
  111,
  submitted.offer.id,
  revisionInput
);

assert.equal(revised.revised, true);
assert.equal(revised.approval?.decision, "approved");

console.log("Player-driven counteroffer successfully executed: PASS");

assert.equal(
  readyUniverse.contractOffers?.length,
  1
);

console.log("Player demands trigger revisions without competing offers: PASS");

assert.equal(revised.offer.id, submitted.offer.id);
assert.equal(revised.offer.playerId, 100);
assert.equal(revised.offer.teamId, 147);

console.log("Original contract offer identity preserved: PASS");

assert.ok(
  revised.offer.totalValueMillions >
    submitted.offer.totalValueMillions
);

console.log("Revised contract improves existing terms: PASS");

const revisedPreference = {
  ...currentPreference,
  years: revised.offer.years,
  annualSalaryMillions:
    revised.offer.annualSalaryMillions,
};

const revisedScore =
  evaluatePlayerContractPreference(
    revisedPreference
  ).overallScore;

assert.ok(
  revisedScore >= decision.thresholds.acceptanceScore
);

console.log("Revised contract satisfies player expectations: PASS");

assert.equal(
  revised.offer.lastRevisedDate,
  readyUniverse.currentDate
);

console.log("Player-driven revision date correctly recorded: PASS");

assert.equal(
  revised.universe.contractOffers?.length,
  1
);

console.log("No duplicate contract offers created: PASS");

const repeated = reviseAIContractForPlayerDemand(
  revised.universe,
  111,
  revised.offer.id,
  {
    ...revisionInput,
    currentPreference: revisedPreference,
    decision: evaluatePlayerContractDecision({
      playerId: 100,
      age: 28,
      marketAnnualSalaryMillions: 20,
      negotiationStartDate: "2026-11-14",
      currentDate: readyUniverse.currentDate,
      preferredOfferScore: revisedScore,
    }),
  }
);

assert.equal(repeated.revised, false);
assert.match(repeated.reason, /cooldown/i);

console.log("Player-driven revisions restart negotiation cooldowns: PASS");

const expensiveUniverse =
  structuredClone(readyUniverse);

expensiveUniverse.teams[0].payrollMillions = 400;

const denied = reviseAIContractForPlayerDemand(
  expensiveUniverse,
  111,
  submitted.offer.id,
  {
    ...revisionInput,
    projectedWar: 0,
    needScore: 0,
  }
);

assert.equal(denied.revised, false);
assert.deepEqual(denied.offer, submitted.offer);

console.log("Ownership denial preserves existing contract offer: PASS");

const restricted = reviseAIContractForPlayerDemand(
  readyUniverse,
  111,
  submitted.offer.id,
  {
    ...revisionInput,
    maximumAnnualSalaryMillions: 19,
  }
);

assert.equal(restricted.revised, false);

console.log("Financially infeasible demands prevented: PASS");

assert.throws(() =>
  reviseAIContractForPlayerDemand(
    readyUniverse,
    147,
    submitted.offer.id,
    revisionInput
  )
);

console.log("Human-controlled contract offers protected: PASS");

assert.throws(() =>
  reviseAIContractForPlayerDemand(
    readyUniverse,
    111,
    submitted.offer.id,
    {
      ...revisionInput,
      currentPreference: {
        ...currentPreference,
        annualSalaryMillions: 19,
      },
    }
  )
);

console.log("Mismatched contract terms rejected: PASS");

assert.throws(() =>
  reviseAIContractForPlayerDemand(
    {
      ...readyUniverse,
      currentDate: "2026-12-30",
    },
    111,
    submitted.offer.id,
    revisionInput
  )
);

console.log("Outdated player decisions rejected: PASS");

assert.deepEqual(readyUniverse, beforeRevision);
assert.deepEqual(universe, before);

console.log("Original franchise universes unchanged: PASS");

console.log("\nPLAYER DEMAND REVISION TESTS: PASS");
