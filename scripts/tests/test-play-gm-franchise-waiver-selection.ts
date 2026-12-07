import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import type { GMWaiverClaim } from "../../src/lib/play-gm/waiverTypes";
import { selectFranchiseWinningWaiverClaim } from "../../src/lib/play-gm/selectFranchiseWinningWaiverClaim";

const openingDates = [
  "2026-03-26",
  "2027-03-25",
  "2028-03-30",
];

function claim(
  teamId: number,
  overrides: Partial<GMWaiverClaim> = {}
): GMWaiverClaim {
  return {
    id: crypto.randomUUID(),
    dfaRecordId: "current-dfa",
    playerId: 100,
    originatingTeamId: 147,
    claimingTeamId: teamId,
    submittedDate: "2026-12-12",
    status: "pending",
    resolvedDate: null,
    resolutionReason: null,
    ...overrides,
  };
}

function historicalClaim(teamId: number): GMWaiverClaim {
  return claim(teamId, {
    dfaRecordId: "historical-dfa",
    submittedDate: "2026-07-10",
    resolvedDate: "2026-07-12",
    status: "awarded",
    resolutionReason: "Claim awarded.",
  });
}

const universe = {
  currentDate: "2026-12-14",
  season: 2027,
  teams: [
    { id: 147 },
    { id: 111 },
    { id: 119 },
  ],
  players: [{ id: 100 }],
  dfaRecords: [
    {
      id: "current-dfa",
      playerId: 100,
      teamId: 147,
      status: "on-waivers",
    },
  ],
  waiverClaims: [
    claim(111),
    claim(119),
  ],
  teamStandings: [
    { teamId: 147, season: 2026, wins: 90, losses: 72 },
    { teamId: 111, season: 2026, wins: 65, losses: 97 },
    { teamId: 119, season: 2026, wins: 95, losses: 67 },
  ],
} as unknown as GMUniverse;

function select(value: GMUniverse = universe) {
  return selectFranchiseWinningWaiverClaim(
    value,
    "current-dfa",
    2026,
    openingDates
  );
}

function withHistory(...teamIds: number[]): GMUniverse {
  const value = structuredClone(universe);

  value.waiverClaims!.push(
    ...teamIds.map(historicalClaim)
  );

  return value;
}

assert.equal(select().winningTeamId, 111);

console.log("Normal standings priority preserved: PASS");

const restricted = select(withHistory(111));

assert.equal(restricted.winningTeamId, 119);
assert.deepEqual(restricted.restrictedTeamIds, [111]);

console.log("Unrestricted claimant receives priority: PASS");

assert.equal(
  select(withHistory(111, 119)).winningTeamId,
  111
);

console.log("All restricted claimants use normal priority: PASS");

assert.equal(
  select(withHistory(119)).winningTeamId,
  111
);

console.log("Restriction on lower-priority claimant handled: PASS");

const offseason = withHistory(111);
offseason.currentDate = "2027-01-15";

assert.equal(select(offseason).winningTeamId, 119);
assert.equal(
  select(offseason).reportingPeriodStart,
  "2026-02-11"
);

console.log("Offseason restrictions carried forward: PASS");

const reset = withHistory(111);
reset.currentDate = "2027-02-10";

assert.equal(select(reset).winningTeamId, 111);
assert.deepEqual(select(reset).restrictedTeamIds, []);
assert.equal(
  select(reset).reportingPeriodStart,
  "2027-02-10"
);

console.log("Annual reporting date resets restrictions: PASS");

const single = withHistory(111);

single.waiverClaims = single.waiverClaims!.filter(
  entry => entry.claimingTeamId === 111
);

assert.equal(select(single).winningTeamId, 111);

console.log("Sole restricted claimant remains eligible: PASS");

const noClaims = structuredClone(universe);
noClaims.waiverClaims = [];

assert.equal(select(noClaims).status, "no-claims");
assert.equal(select(noClaims).winningTeamId, null);

console.log("No pending claims handled: PASS");

const inconsistent = structuredClone(universe);
inconsistent.waiverClaims![0].playerId = 999;

assert.throws(
  () => select(inconsistent),
  /Waiver claim record inconsistency/
);

console.log("Inconsistent player identity rejected: PASS");

const wrongOrigin = structuredClone(universe);
wrongOrigin.waiverClaims![0].originatingTeamId = 119;

assert.throws(
  () => select(wrongOrigin),
  /Waiver claim record inconsistency/
);

console.log("Inconsistent originating organization rejected: PASS");

const duplicate = structuredClone(universe);
duplicate.dfaRecords!.push(
  structuredClone(duplicate.dfaRecords![0])
);

assert.throws(
  () => select(duplicate),
  /Missing or duplicate DFA record/
);

console.log("Duplicate DFA record rejected: PASS");

const missing = structuredClone(universe);
missing.dfaRecords = [];

assert.throws(
  () => select(missing),
  /Missing or duplicate DFA record/
);

console.log("Missing DFA record rejected: PASS");

const cleared = structuredClone(universe);
cleared.dfaRecords![0].status = "cleared-waivers";

assert.throws(
  () => select(cleared),
  /Player is not currently on waivers/
);

console.log("Cleared waiver record rejected: PASS");

const original = withHistory(111);
const before = structuredClone(original);

select(original);

assert.deepEqual(original, before);

console.log("Original franchise universe preserved: PASS");

console.log("\nFRANCHISE WAIVER SELECTION TESTS: PASS");
