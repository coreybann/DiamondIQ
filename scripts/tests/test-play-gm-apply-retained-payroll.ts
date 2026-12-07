import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  applyRetainedPayrollReconciliation,
} from "../../src/lib/play-gm/applyRetainedPayrollReconciliation";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const base: GMRetainedSalaryObligation = {
  id: "obligation-1",
  teamId: 147,
  playerId: 100,
  sourceRecordId: "dfa-1",
  source: "outright-election",
  season: 2027,
  createdDate: "2026-11-18",
  annualSalaryMillions: 5,
  retainedSalaryMillions: 4,
  remainingGuaranteedSalaryMillions: 15,
  totalRetainedSalaryMillions: 15,
  totalForfeitedSalaryMillions: 0,
  status: "active",
  seasonAllocations: [
    { season: 2027, retainedSalaryMillions: 4 },
    { season: 2028, retainedSalaryMillions: 5 },
    { season: 2029, retainedSalaryMillions: 6 },
  ],
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-18T00:00:00Z",
  currentDate: "2026-11-18",
  season: 2027,
  players: [],
  transactions: [],
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [],
      payrollMillions: 120,
      payrollKnown: false,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    },
  ],
  retainedSalaryObligations: [
    base,
    {
      ...structuredClone(base),
      id: "obligation-2",
      playerId: 200,
      sourceRecordId: "dfa-2",
      totalRetainedSalaryMillions: 3,
      remainingGuaranteedSalaryMillions: 3,
      retainedSalaryMillions: 3,
      seasonAllocations: [
        { season: 2027, retainedSalaryMillions: 3 },
      ],
    },
    {
      ...structuredClone(base),
      id: "obligation-3",
      playerId: 300,
      sourceRecordId: "dfa-3",
      teamId: 111,
    },
  ],
};



const before = structuredClone(universe);

const baseline = {
  season: 2027,
  payrollMillions: 120,
  includedRetainedSalaryMillions: 10,
};

const baselineBefore = structuredClone(baseline);

const result = applyRetainedPayrollReconciliation(
  universe,
  147,
  baseline
);

assert.equal(result.applied, true);
assert.equal(result.universe.teams[0].payrollMillions, 117);
pass("Confirmed payroll reduction applied");

assert.equal(
  result.universe.teams[1].payrollMillions,
  100
);
pass("Other organization payroll preserved");

assert.equal(
  result.universe.teams[0].payrollKnown,
  universe.teams[0].payrollKnown
);
pass("Existing payroll uncertainty preserved");

assert.deepEqual(result.nextBaseline, {
  season: 2027,
  payrollMillions: 117,
  includedRetainedSalaryMillions: 7,
});
pass("Updated accounting baseline returned");

assert.throws(
  () => applyRetainedPayrollReconciliation(
    result.universe,
    147,
    baseline
  ),
  /baseline is outdated/
);
pass("Repeated adjustment with stale baseline rejected");

const repeated = applyRetainedPayrollReconciliation(
  result.universe,
  147,
  result.nextBaseline!
);

assert.equal(repeated.applied, false);
assert.equal(
  repeated.universe.teams[0].payrollMillions,
  117
);
pass("Updated baseline prevents double counting");

const addition = applyRetainedPayrollReconciliation(
  universe,
  147,
  {
    ...baseline,
    includedRetainedSalaryMillions: 0,
  }
);

assert.equal(addition.applied, true);
assert.equal(
  addition.universe.teams[0].payrollMillions,
  127
);
pass("Previously excluded retained salary added");

const unchanged = applyRetainedPayrollReconciliation(
  universe,
  147,
  {
    ...baseline,
    includedRetainedSalaryMillions: 7,
  }
);

assert.equal(unchanged.applied, false);
assert.equal(unchanged.universe, universe);
pass("Unnecessary payroll modifications avoided");

const unknown = applyRetainedPayrollReconciliation(
  universe,
  147,
  {
    ...baseline,
    includedRetainedSalaryMillions: null,
  }
);

assert.equal(unknown.applied, false);
assert.equal(unknown.nextBaseline, null);
assert.equal(unknown.universe, universe);
pass("Unknown accounting baseline blocks adjustment");

const unresolved = structuredClone(universe);

unresolved.retainedSalaryObligations!.push({
  ...structuredClone(base),
  id: "unresolved",
  playerId: 400,
  sourceRecordId: "dfa-4",
  status: "requires-review",
  retainedSalaryMillions: null,
  seasonAllocations: undefined,
});

const review = applyRetainedPayrollReconciliation(
  unresolved,
  147,
  baseline
);

assert.equal(review.applied, false);
assert.equal(review.universe, unresolved);
assert.equal(review.nextBaseline, null);
pass("Unresolved salary obligations block execution");

assert.deepEqual(
  result.universe.retainedSalaryObligations,
  universe.retainedSalaryObligations
);
pass("Retained salary ledger preserved");

assert.deepEqual(
  result.universe.players,
  universe.players
);

assert.deepEqual(
  result.universe.transactions,
  universe.transactions
);
pass("Player records and transaction history preserved");

assert.deepEqual(universe, before);
assert.deepEqual(baseline, baselineBefore);
pass("Original universe and accounting inputs preserved");

console.log(
  "\nAPPLY RETAINED PAYROLL TESTS: PASS"
);
