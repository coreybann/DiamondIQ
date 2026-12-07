import assert from "node:assert/strict";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  allocateRetainedSalaryBySeason,
} from "../../src/lib/play-gm/allocateRetainedSalaryBySeason";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const obligation: GMRetainedSalaryObligation = {
  id: "obligation-1",
  teamId: 147,
  playerId: 100,
  sourceRecordId: "dfa-1",
  source: "outright-election",
  season: 2027,
  createdDate: "2026-11-18",
  annualSalaryMillions: 5,
  retainedSalaryMillions: null,
  remainingGuaranteedSalaryMillions: 15,
  totalRetainedSalaryMillions: 15,
  totalForfeitedSalaryMillions: 0,
  status: "requires-review",
};

const allocations = [
  { season: 2027, retainedSalaryMillions: 4 },
  { season: 2028, retainedSalaryMillions: 5 },
  { season: 2029, retainedSalaryMillions: 6 },
];

const before = structuredClone(obligation);
const allocationsBefore = structuredClone(allocations);

const result = allocateRetainedSalaryBySeason(
  obligation,
  allocations
);

assert.equal(result.allocations.length, 3);
pass("Multiyear salary allocation supported");

assert.equal(result.allocatedSalaryMillions, 15);
pass("Total retained compensation reconciles");

assert.equal(
  result.currentSeasonRetainedSalaryMillions,
  4
);
pass("Current season obligation isolated");

assert.equal(result.allocations[2].retainedSalaryMillions, 6);
pass("Future season obligations preserved");

assert.equal(result.obligationId, obligation.id);
assert.equal(result.playerId, obligation.playerId);
assert.equal(result.teamId, obligation.teamId);
pass("Obligation identity preserved");

const sorted = allocateRetainedSalaryBySeason(
  obligation,
  [...allocations].reverse()
);

assert.deepEqual(sorted.allocations, allocations);
pass("Seasonal allocations sorted chronologically");

const deferred = allocateRetainedSalaryBySeason(
  obligation,
  [
    { season: 2028, retainedSalaryMillions: 7 },
    { season: 2029, retainedSalaryMillions: 8 },
  ]
);

assert.equal(
  deferred.currentSeasonRetainedSalaryMillions,
  0
);
pass("Deferred salary payments supported");

const zero = allocateRetainedSalaryBySeason(
  {
    ...obligation,
    totalRetainedSalaryMillions: 0,
  },
  []
);

assert.equal(zero.allocatedSalaryMillions, 0);
assert.equal(zero.currentSeasonRetainedSalaryMillions, 0);
pass("Zero retained salary supported");

assert.throws(
  () => allocateRetainedSalaryBySeason(
    {
      ...obligation,
      totalRetainedSalaryMillions: null,
    },
    allocations
  ),
  /Total retained salary is unknown/
);
pass("Unknown retained compensation protected");

assert.throws(
  () => allocateRetainedSalaryBySeason(
    obligation,
    [
      { season: 2027, retainedSalaryMillions: 10 },
    ]
  ),
  /do not reconcile/
);
pass("Incomplete salary allocations rejected");

assert.throws(
  () => allocateRetainedSalaryBySeason(
    obligation,
    [
      { season: 2027, retainedSalaryMillions: 20 },
    ]
  ),
  /do not reconcile/
);
pass("Excessive salary allocations rejected");

assert.throws(
  () => allocateRetainedSalaryBySeason(
    obligation,
    [
      { season: 2027, retainedSalaryMillions: 5 },
      { season: 2027, retainedSalaryMillions: 10 },
    ]
  ),
  /Duplicate retained salary season/
);
pass("Duplicate contract seasons rejected");

for (const season of [2026, 2027.5, 2101, NaN]) {
  assert.throws(
    () => allocateRetainedSalaryBySeason(
      obligation,
      [{ season, retainedSalaryMillions: 15 }]
    ),
    /Invalid retained salary season/
  );
}
pass("Invalid allocation seasons rejected");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(
    () => allocateRetainedSalaryBySeason(
      obligation,
      [{
        season: 2027,
        retainedSalaryMillions: amount,
      }]
    ),
    /Invalid seasonal retained salary/
  );
}
pass("Invalid seasonal compensation rejected");

const fractional = allocateRetainedSalaryBySeason(
  {
    ...obligation,
    totalRetainedSalaryMillions: 0.3,
  },
  [
    { season: 2027, retainedSalaryMillions: 0.1 },
    { season: 2028, retainedSalaryMillions: 0.2 },
  ]
);

assert.equal(fractional.allocatedSalaryMillions, 0.3);
pass("Fractional salary allocations reconcile");

assert.deepEqual(obligation, before);
assert.deepEqual(allocations, allocationsBefore);
pass("Original obligation and payment schedule preserved");

console.log(
  "\nRETAINED SALARY ALLOCATION TESTS: PASS"
);
