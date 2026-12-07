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

const approved = evaluateAIContractDemandOwnership(
  universe,
  147,
  input
);

assert.equal(approved.shouldCounter, true);
assert.ok(approved.approvedOptionCount > 0);

console.log("Feasible player demands receive ownership approval: PASS");

assert.equal(
  approved.evaluatedOptionCount,
  demandEvaluation.contractOptions!.optionCount
);

console.log("Every contract alternative evaluated: PASS");

assert.equal(
  approved.selectedOption?.approval.decision,
  "approved"
);

console.log("Selected counteroffer receives ownership approval: PASS");

assert.equal(
  approved.selectedOption?.totalValueMillions,
  Math.min(
    ...approved.approvedOptions.map(
      option => option.totalValueMillions
    )
  )
);

console.log("Lowest-cost approved alternative selected: PASS");

assert.equal(
  approved.approvedOptionCount +
    approved.deniedOptionCount,
  approved.evaluatedOptionCount
);

console.log("Ownership approval counts reconciled: PASS");

const expensiveUniverse = structuredClone(universe);
expensiveUniverse.teams[0].payrollMillions = 400;

const denied = evaluateAIContractDemandOwnership(
  expensiveUniverse,
  147,
  {
    ...input,
    projectedWar: 0,
    needScore: 0,
  }
);

assert.equal(denied.shouldCounter, false);
assert.equal(denied.approvedOptionCount, 0);
assert.equal(denied.selectedOption, null);

console.log("Excessive financial commitments denied: PASS");

const reservedUniverse = structuredClone(universe);

reservedUniverse.contractOffers = [{
  id: "other-pending-offer",
  playerId: 200,
  teamId: 147,
  years: 3,
  annualSalaryMillions: 25,
  totalValueMillions: 75,
  status: "pending",
  createdDate: universe.currentDate,
  resolvedDate: null,
}];

const reserved = evaluateAIContractDemandOwnership(
  reservedUniverse,
  147,
  input
);

assert.ok(
  reserved.evaluatedOptions.every(
    option =>
      option.approval.reservedPayrollMillions === 25
  )
);

console.log("Other pending contract commitments included: PASS");

const satisfiedDemand =
  evaluateAIPlayerContractDemand({
    decision: evaluatePlayerContractDecision({
      ...decision.timing,
      playerId: 100,
      age: 28,
      marketAnnualSalaryMillions: 20,
      negotiationStartDate: "2026-11-14",
      currentDate: "2027-02-14",
      preferredOfferScore:
        decision.preferredOfferScore,
    }),
    currentPreference,
    maximumAnnualSalaryMillions: 30,
  });

const satisfied = evaluateAIContractDemandOwnership(
  universe,
  147,
  {
    ...input,
    demandEvaluation: satisfiedDemand,
  }
);

assert.equal(satisfied.evaluatedOptionCount, 0);
assert.equal(satisfied.shouldCounter, false);

console.log("Unnecessary ownership evaluations avoided: PASS");

assert.throws(() =>
  evaluateAIContractDemandOwnership(
    universe, 999, input
  )
);

console.log("Invalid AI team rejected: PASS");

for (const needScore of [-1, 101, Infinity, NaN]) {
  assert.throws(() =>
    evaluateAIContractDemandOwnership(
      universe,
      147,
      { ...input, needScore }
    )
  );
}

console.log("Invalid ownership evaluation inputs rejected: PASS");

assert.deepEqual(universe, before);

console.log("Original franchise universe unchanged: PASS");

console.log("\nCONTRACT DEMAND OWNERSHIP TESTS: PASS");

let mixedScenario: {
  payroll: number;
  projectedWar: number;
  needScore: number;
  result: ReturnType<
    typeof evaluateAIContractDemandOwnership
  >;
} | null = null;

for (
  let payroll = 290;
  payroll <= 380 && !mixedScenario;
  payroll += 0.5
) {
  for (const projectedWar of [2, 3, 4, 5]) {
    for (const needScore of [40, 60, 80, 95]) {
      const testUniverse = structuredClone(universe);

      testUniverse.teams[0].payrollMillions = payroll;

      const result = evaluateAIContractDemandOwnership(
        testUniverse,
        147,
        {
          demandEvaluation,
          projectedWar,
          needScore,
        }
      );

      if (
        result.approvedOptionCount > 0 &&
        result.deniedOptionCount > 0
      ) {
        mixedScenario = {
          payroll,
          projectedWar,
          needScore,
          result,
        };

        break;
      }
    }

    if (mixedScenario) break;
  }
}

assert.ok(
  mixedScenario,
  "Expected a mixed ownership approval scenario."
);

console.log("Mixed ownership approval scenario identified: PASS");

const mixed = mixedScenario.result;

assert.ok(mixed.approvedOptionCount > 0);
assert.ok(mixed.deniedOptionCount > 0);

console.log("Ownership distinguishes between contract structures: PASS");

assert.equal(mixed.shouldCounter, true);
assert.ok(mixed.selectedOption);

console.log("Partial ownership approval permits negotiations: PASS");

assert.equal(mixed.selectedOption.approved, true);
assert.equal(
  mixed.selectedOption.approval.decision,
  "approved"
);

console.log("Denied contract alternatives cannot be selected: PASS");

assert.equal(
  mixed.selectedOption.totalValueMillions,
  Math.min(
    ...mixed.approvedOptions.map(
      option => option.totalValueMillions
    )
  )
);

console.log("Lowest-cost approved contract selected: PASS");

assert.ok(
  mixed.selectedOption.projectedPreferenceScore >=
    decision.thresholds.acceptanceScore
);

console.log("Selected alternative satisfies player expectations: PASS");

assert.deepEqual(universe, before);

console.log("Mixed ownership evaluation preserves original universe: PASS");

console.log("\nMIXED OWNERSHIP SCENARIO", {
  payroll: mixedScenario.payroll,
  projectedWar: mixedScenario.projectedWar,
  needScore: mixedScenario.needScore,
  approved: mixed.approvedOptionCount,
  denied: mixed.deniedOptionCount,
});

console.table(
  mixed.evaluatedOptions.map(option => ({
    years: option.years,
    aav: option.annualSalaryMillions,
    totalValue: option.totalValueMillions,
    approved: option.approved,
    decision: option.approval.decision,
  }))
);

console.log("\nMIXED OWNERSHIP APPROVAL TESTS: PASS");
