import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  buildRetainedPayrollBaseline,
} from "../../src/lib/play-gm/buildRetainedPayrollBaseline";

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


universe.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = 5;

universe.retainedSalaryObligations![1]
  .payrollIncludedSalaryMillions = 3;

universe.retainedSalaryObligations![2]
  .payrollIncludedSalaryMillions = 4;

const before = structuredClone(universe);

const baseline = buildRetainedPayrollBaseline(
  universe, 147
);

assert.equal(baseline.includedRetainedSalaryMillions, 8);
pass("Included transaction salaries aggregated");

assert.equal(baseline.payrollMillions, 120);
assert.equal(baseline.season, 2027);
pass("Current payroll accounting baseline established");

assert.equal(
  buildRetainedPayrollBaseline(
    universe, 111
  ).includedRetainedSalaryMillions,
  4
);
pass("Independent organization baselines supported");

const unknown = structuredClone(universe);

unknown.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = null;

assert.equal(
  buildRetainedPayrollBaseline(
    unknown, 147
  ).includedRetainedSalaryMillions,
  null
);
pass("Unknown included salary prevents reconciliation");

const legacy = structuredClone(universe);

delete legacy.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions;

assert.equal(
  buildRetainedPayrollBaseline(
    legacy, 147
  ).includedRetainedSalaryMillions,
  null
);
pass("Legacy obligations remain safely unresolved");

const zero = structuredClone(universe);

zero.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = 0;

assert.equal(
  buildRetainedPayrollBaseline(
    zero, 147
  ).includedRetainedSalaryMillions,
  3
);
pass("Confirmed zero included salary supported");

const future = structuredClone(universe);
future.retainedSalaryObligations![0].season = 2028;

assert.equal(
  buildRetainedPayrollBaseline(
    future, 147
  ).includedRetainedSalaryMillions,
  3
);
pass("Future obligations excluded from current baseline");

const previous = structuredClone(universe);
previous.season = 2028;

assert.equal(
  buildRetainedPayrollBaseline(
    previous, 147
  ).includedRetainedSalaryMillions,
  null
);
pass("Previous-season accounting requires reconciliation");

const duplicate = structuredClone(universe);

duplicate.retainedSalaryObligations!.push({
  ...duplicate.retainedSalaryObligations![0],
  id: "duplicate",
});

assert.throws(
  () => buildRetainedPayrollBaseline(duplicate, 147),
  /Duplicate payroll baseline obligation/
);
pass("Duplicate transaction accounting rejected");

for (const amount of [-1, NaN, Infinity]) {
  const invalid = structuredClone(universe);

  invalid.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions = amount;

  assert.throws(
    () => buildRetainedPayrollBaseline(invalid, 147),
    /Invalid included obligation salary/
  );
}
pass("Invalid included compensation rejected");

const excessive = structuredClone(universe);

excessive.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = 150;

assert.throws(
  () => buildRetainedPayrollBaseline(excessive, 147),
  /exceeds team payroll/
);
pass("Excessive included compensation rejected");

assert.throws(
  () => buildRetainedPayrollBaseline(universe, 999),
  /Invalid payroll baseline team/
);
pass("Unknown organizations rejected");

const empty = structuredClone(universe);
empty.retainedSalaryObligations = [];

assert.equal(
  buildRetainedPayrollBaseline(
    empty, 147
  ).includedRetainedSalaryMillions,
  0
);
pass("Empty retained salary ledger supported");

assert.deepEqual(universe, before);
pass("Original universe and payroll balances preserved");

console.log(
  "\nRETAINED PAYROLL BASELINE TESTS: PASS"
);
