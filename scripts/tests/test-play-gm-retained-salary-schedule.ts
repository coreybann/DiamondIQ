import assert from "node:assert/strict";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";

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

const result = applyRetainedSalarySchedule(
  obligation,
  allocations
);

assert.deepEqual(result.seasonAllocations, allocations);
pass("Seasonal payment schedule stored in ledger");

assert.equal(result.retainedSalaryMillions, 4);
pass("Originating season retained salary recorded");

assert.equal(result.totalRetainedSalaryMillions, 15);
pass("Total multiyear obligation preserved");

assert.equal(result.status, "active");
pass("Fully allocated obligation becomes active");

assert.equal(result.annualSalaryMillions, 5);
pass("Original annual salary preserved");

assert.equal(result.id, obligation.id);
assert.equal(result.teamId, obligation.teamId);
assert.equal(result.playerId, obligation.playerId);
assert.equal(result.sourceRecordId, obligation.sourceRecordId);
pass("Original obligation identity preserved");

const deferred = applyRetainedSalarySchedule(
  obligation,
  [
    { season: 2028, retainedSalaryMillions: 7 },
    { season: 2029, retainedSalaryMillions: 8 },
  ]
);

assert.equal(deferred.retainedSalaryMillions, 0);
assert.equal(deferred.status, "active");
pass("Future-only obligations remain active");

const zero = applyRetainedSalarySchedule(
  {
    ...obligation,
    totalRetainedSalaryMillions: 0,
    totalForfeitedSalaryMillions: 15,
    retainedSalaryMillions: 0,
    status: "resolved",
  },
  []
);

assert.equal(zero.status, "resolved");
assert.equal(zero.retainedSalaryMillions, 0);
assert.deepEqual(zero.seasonAllocations, []);
pass("Zero retained obligations remain resolved");

assert.throws(
  () => applyRetainedSalarySchedule(
    result,
    allocations
  ),
  /schedule already established/
);
pass("Duplicate schedule application prevented");

assert.throws(
  () => applyRetainedSalarySchedule(
    {
      ...obligation,
      status: "active",
    },
    allocations
  ),
  /Invalid retained salary obligation status/
);
pass("Previously active obligations protected");

assert.throws(
  () => applyRetainedSalarySchedule(
    {
      ...obligation,
      totalRetainedSalaryMillions: null,
    },
    allocations
  ),
  /Total retained salary is unknown/
);
pass("Unknown financial obligations protected");

assert.throws(
  () => applyRetainedSalarySchedule(
    obligation,
    [
      { season: 2027, retainedSalaryMillions: 10 },
    ]
  ),
  /do not reconcile/
);
pass("Incomplete payment schedules rejected");

assert.notEqual(result.seasonAllocations, allocations);
assert.notEqual(result.seasonAllocations![0], allocations[0]);
pass("Stored schedule independently copied");

assert.deepEqual(obligation, before);
assert.deepEqual(allocations, allocationsBefore);
pass("Original obligation and payment schedule preserved");

console.log(
  "\nRETAINED SALARY SCHEDULE TESTS: PASS"
);
