import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import {
  evaluateTeamRetainedSalary,
} from "../../src/lib/play-gm/evaluateTeamRetainedSalary";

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

const current = evaluateTeamRetainedSalary(
  universe,
  147
);

assert.equal(current.knownRetainedSalaryMillions, 7);
pass("Current season obligations aggregated");

assert.equal(current.knownFutureSalaryMillions, 11);
pass("Future salary commitments calculated separately");

assert.equal(current.obligationCount, 2);
pass("Other organizations excluded");

assert.equal(current.retainedSalaryComplete, true);
pass("Complete salary coverage recognized");

assert.equal(
  evaluateTeamRetainedSalary(
    universe, 111
  ).knownRetainedSalaryMillions,
  4
);
pass("Independent team obligations supported");

const future = evaluateTeamRetainedSalary(
  universe, 147, 2028
);

assert.equal(future.knownRetainedSalaryMillions, 5);
assert.equal(future.knownFutureSalaryMillions, 6);
pass("Future season commitments evaluated correctly");

const expired = evaluateTeamRetainedSalary(
  universe, 147, 2030
);

assert.equal(expired.knownRetainedSalaryMillions, 0);
assert.equal(expired.knownFutureSalaryMillions, 0);
pass("Expired payment schedules excluded");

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

const review = evaluateTeamRetainedSalary(
  unresolved, 147
);

assert.equal(review.retainedSalaryComplete, false);
assert.deepEqual(
  review.unresolvedObligationIds,
  ["unresolved"]
);
pass("Unallocated obligations flagged for review");

assert.equal(review.knownRetainedSalaryMillions, 7);
pass("Known commitments preserved despite uncertainty");

const legacy = structuredClone(universe);

legacy.retainedSalaryObligations!.push({
  id: "legacy",
  teamId: 147,
  playerId: 500,
  sourceRecordId: "legacy-release",
  source: "release",
  season: 2027,
  createdDate: "2026-11-18",
  annualSalaryMillions: 2,
  retainedSalaryMillions: 2,
  status: "active",
});

assert.equal(
  evaluateTeamRetainedSalary(
    legacy, 147
  ).knownRetainedSalaryMillions,
  9
);
pass("Legacy annual obligations supported");

assert.equal(
  evaluateTeamRetainedSalary(
    legacy, 147, 2028
  ).knownRetainedSalaryMillions,
  5
);
pass("Legacy annual salary not carried into future seasons");

const zero = structuredClone(universe);

zero.retainedSalaryObligations!.push({
  ...structuredClone(base),
  id: "zero",
  playerId: 600,
  sourceRecordId: "dfa-6",
  status: "resolved",
  retainedSalaryMillions: 0,
  totalRetainedSalaryMillions: 0,
  seasonAllocations: undefined,
});

assert.equal(
  evaluateTeamRetainedSalary(
    zero, 147
  ).retainedSalaryComplete,
  true
);
pass("Resolved zero obligations excluded");

const duplicate = structuredClone(universe);

duplicate.retainedSalaryObligations!.push({
  ...structuredClone(base),
  id: "duplicate",
});

assert.throws(
  () => evaluateTeamRetainedSalary(duplicate, 147),
  /Duplicate retained salary obligation/
);
pass("Duplicate transaction obligations rejected");

assert.throws(
  () => evaluateTeamRetainedSalary(universe, 999),
  /Invalid retained salary team/
);
pass("Unknown organizations rejected");

assert.throws(
  () => evaluateTeamRetainedSalary(
    universe, 147, 2027.5
  ),
  /Invalid retained salary reference season/
);
pass("Invalid reference seasons rejected");

const empty = structuredClone(universe);
empty.retainedSalaryObligations = [];

const emptyResult = evaluateTeamRetainedSalary(
  empty, 147
);

assert.equal(emptyResult.knownRetainedSalaryMillions, 0);
assert.equal(emptyResult.retainedSalaryComplete, true);
pass("Empty obligation ledger supported");

assert.deepEqual(universe, before);
pass("Original universe and payroll balances preserved");

console.log("\nTEAM RETAINED SALARY TESTS: PASS");
