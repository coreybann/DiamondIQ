import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  evaluateRetainedPayrollReconciliation,
} from "../../src/lib/play-gm/evaluateRetainedPayrollReconciliation";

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
  includedRetainedSalaryMillions: 7,
};

const baselineBefore = structuredClone(baseline);

const unchanged =
  evaluateRetainedPayrollReconciliation(
    universe, 147, baseline
  );

assert.equal(unchanged.reconciledPayrollMillions, 120);
assert.equal(unchanged.payrollAdjustmentMillions, 0);
assert.equal(unchanged.status, "unchanged");
pass("Existing retained salary not counted twice");

const addition =
  evaluateRetainedPayrollReconciliation(
    universe, 147, {
      ...baseline,
      includedRetainedSalaryMillions: 0,
    }
  );

assert.equal(addition.reconciledPayrollMillions, 127);
assert.equal(addition.payrollAdjustmentMillions, 7);
pass("Previously excluded obligations added");

const reduction =
  evaluateRetainedPayrollReconciliation(
    universe, 147, {
      ...baseline,
      includedRetainedSalaryMillions: 10,
    }
  );

assert.equal(reduction.reconciledPayrollMillions, 117);
assert.equal(reduction.payrollAdjustmentMillions, -3);
pass("Excess existing salary allocation removed");

assert.equal(addition.knownFutureSalaryMillions, 11);
assert.equal(addition.payrollAdjustmentMillions, 7);
pass("Future commitments excluded from current payroll");

const missing =
  evaluateRetainedPayrollReconciliation(
    universe, 147
  );

assert.equal(missing.canReconcile, false);
assert.equal(missing.reconciledPayrollMillions, null);
pass("Missing accounting baseline prevents reconciliation");

const unknown =
  evaluateRetainedPayrollReconciliation(
    universe, 147, {
      ...baseline,
      includedRetainedSalaryMillions: null,
    }
  );

assert.equal(unknown.canReconcile, false);
pass("Unknown included compensation protected");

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

const review =
  evaluateRetainedPayrollReconciliation(
    unresolved, 147, baseline
  );

assert.equal(review.canReconcile, false);
assert.equal(review.payrollAdjustmentMillions, null);
assert.deepEqual(
  review.unresolvedObligationIds,
  ["unresolved"]
);
pass("Unresolved obligations prevent payroll adjustments");

assert.throws(
  () => evaluateRetainedPayrollReconciliation(
    universe, 147, {
      ...baseline,
      season: 2028,
    }
  ),
  /baseline season mismatch/
);
pass("Incorrect accounting season rejected");

assert.throws(
  () => evaluateRetainedPayrollReconciliation(
    universe, 147, {
      ...baseline,
      payrollMillions: 125,
    }
  ),
  /baseline is outdated/
);
pass("Outdated payroll baseline rejected");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(
    () => evaluateRetainedPayrollReconciliation(
      universe, 147, {
        ...baseline,
        payrollMillions: amount,
      }
    ),
    /Invalid payroll baseline/
  );
}
pass("Invalid payroll balances rejected");

for (const amount of [-1, NaN, Infinity, 121]) {
  assert.throws(
    () => evaluateRetainedPayrollReconciliation(
      universe, 147, {
        ...baseline,
        includedRetainedSalaryMillions: amount,
      }
    ),
    /Invalid included retained salary/
  );
}
pass("Invalid existing salary allocations rejected");

const boston =
  evaluateRetainedPayrollReconciliation(
    universe, 111, {
      season: 2027,
      payrollMillions: 100,
      includedRetainedSalaryMillions: 0,
    }
  );

assert.equal(boston.reconciledPayrollMillions, 104);
pass("Independent organization reconciliation supported");

const empty = structuredClone(universe);
empty.retainedSalaryObligations = [];

const cleared =
  evaluateRetainedPayrollReconciliation(
    empty, 147, baseline
  );

assert.equal(cleared.reconciledPayrollMillions, 113);
pass("Confirmed absence of retained obligations supported");

assert.deepEqual(universe, before);
assert.deepEqual(baseline, baselineBefore);
pass("Original universe and accounting baseline preserved");

console.log(
  "\nRETAINED PAYROLL RECONCILIATION TESTS: PASS"
);
