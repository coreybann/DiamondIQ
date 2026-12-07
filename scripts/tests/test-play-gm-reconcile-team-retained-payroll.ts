import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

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

const result = reconcileTeamRetainedPayroll(
  universe, 147
);

assert.equal(result.applied, true);
assert.equal(result.universe.teams[0].payrollMillions, 119);
pass("Automatic payroll reconciliation executed");

assert.equal(result.ledgerUpdated, true);
assert.equal(
  result.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  4
);
pass("Transaction accounting updated automatically");

assert.equal(
  result.universe.retainedSalaryObligations![1]
    .payrollIncludedSalaryMillions,
  3
);
pass("Correct existing allocations preserved");

assert.equal(
  result.universe.teams[1].payrollMillions,
  100
);
assert.deepEqual(
  result.universe.retainedSalaryObligations![2],
  universe.retainedSalaryObligations![2]
);
pass("Other organization accounting preserved");

const repeated = reconcileTeamRetainedPayroll(
  result.universe, 147
);

assert.equal(repeated.applied, false);
assert.equal(repeated.ledgerUpdated, false);
assert.equal(
  repeated.universe.teams[0].payrollMillions,
  119
);
pass("Repeated automatic reconciliation prevents double counting");

const addition = structuredClone(universe);

addition.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = 0;

addition.retainedSalaryObligations![1]
  .payrollIncludedSalaryMillions = 0;

const added = reconcileTeamRetainedPayroll(
  addition, 147
);

assert.equal(added.universe.teams[0].payrollMillions, 127);
pass("Previously excluded commitments added automatically");

const redistribution = structuredClone(universe);

redistribution.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = 5;

redistribution.retainedSalaryObligations![1]
  .payrollIncludedSalaryMillions = 2;

const redistributed = reconcileTeamRetainedPayroll(
  redistribution, 147
);

assert.equal(redistributed.applied, false);
assert.equal(redistributed.ledgerUpdated, true);
assert.equal(
  redistributed.universe.teams[0].payrollMillions,
  120
);
assert.equal(
  redistributed.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  4
);
assert.equal(
  redistributed.universe.retainedSalaryObligations![1]
    .payrollIncludedSalaryMillions,
  3
);
pass("Ledger corrected without unnecessary payroll changes");

const unknown = structuredClone(universe);

unknown.retainedSalaryObligations![0]
  .payrollIncludedSalaryMillions = null;

const blocked = reconcileTeamRetainedPayroll(
  unknown, 147
);

assert.equal(blocked.applied, false);
assert.equal(blocked.ledgerUpdated, false);
assert.equal(blocked.universe, unknown);
pass("Unknown accounting prevents automatic changes");

const unresolved = structuredClone(universe);

unresolved.retainedSalaryObligations![0]
  .seasonAllocations = undefined;

unresolved.retainedSalaryObligations![0]
  .retainedSalaryMillions = null;

unresolved.retainedSalaryObligations![0]
  .status = "requires-review";

const review = reconcileTeamRetainedPayroll(
  unresolved, 147
);

assert.equal(review.applied, false);
assert.equal(review.ledgerUpdated, false);
assert.equal(review.universe, unresolved);
pass("Unresolved payment schedules block reconciliation");

const future = structuredClone(universe);
future.season = 2028;

const rollover = reconcileTeamRetainedPayroll(
  future, 147
);

assert.equal(rollover.applied, false);
assert.equal(rollover.ledgerUpdated, false);
pass("Unverified season rollover accounting protected");

assert.deepEqual(
  result.universe.players,
  universe.players
);
assert.deepEqual(
  result.universe.transactions,
  universe.transactions
);
pass("Player records and transaction history preserved");

assert.equal(
  result.universe.teams[0].payrollKnown,
  universe.teams[0].payrollKnown
);
pass("Existing payroll uncertainty preserved");

assert.deepEqual(
  result.universe.retainedSalaryObligations![0]
    .seasonAllocations,
  universe.retainedSalaryObligations![0]
    .seasonAllocations
);
pass("Future payment commitments preserved");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log(
  "\nAUTOMATIC RETAINED PAYROLL TESTS: PASS"
);
