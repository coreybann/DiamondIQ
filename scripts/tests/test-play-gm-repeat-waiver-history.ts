import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import type { GMWaiverClaim } from "../../src/lib/play-gm/waiverTypes";
import { getRepeatWaiverClaimRestrictions } from "../../src/lib/play-gm/getRepeatWaiverClaimRestrictions";

function historicalClaim(
  overrides: Partial<GMWaiverClaim> = {}
): GMWaiverClaim {
  return {
    id: crypto.randomUUID(),
    dfaRecordId: "historical-dfa",
    playerId: 100,
    originatingTeamId: 147,
    claimingTeamId: 111,
    submittedDate: "2026-07-10",
    resolvedDate: "2026-07-12",
    status: "awarded",
    resolutionReason: "Claim awarded.",
    ...overrides,
  };
}

const universe = {
  currentDate: "2026-12-14",
  season: 2027,
  teams: [
    { id: 147 },
    { id: 111 },
    { id: 119 },
    { id: 110 },
  ],
  players: [{ id: 100 }, { id: 101 }],
  waiverClaims: [],
} as unknown as GMUniverse;

const reportingStart = "2026-02-10";

function detect(
  claims: GMWaiverClaim[],
  teams: number[] = [111, 119, 110]
) {
  return getRepeatWaiverClaimRestrictions(
    { ...universe, waiverClaims: claims },
    100,
    teams,
    reportingStart
  );
}

assert.deepEqual(detect([]), []);

console.log("No historical claims produces no restrictions: PASS");

assert.deepEqual(detect([historicalClaim()]), [111]);

console.log("Previous successful claim detected: PASS");

assert.deepEqual(
  detect([historicalClaim({ playerId: 101 })]),
  []
);

console.log("Claims involving different players ignored: PASS");

for (const status of [
  "pending",
  "unsuccessful",
  "withdrawn",
  "invalidated",
] as const) {
  assert.deepEqual(
    detect([historicalClaim({ status })]),
    []
  );
}

console.log("Non-awarded claims ignored: PASS");

assert.deepEqual(
  detect([
    historicalClaim({
      submittedDate: "2026-02-07",
      resolvedDate: "2026-02-09",
    }),
  ]),
  []
);

console.log("Awards before reporting period ignored: PASS");

assert.deepEqual(
  detect([
    historicalClaim({
      submittedDate: "2026-02-08",
      resolvedDate: reportingStart,
    }),
  ]),
  [111]
);

console.log("Reporting period boundary included: PASS");

assert.deepEqual(
  detect([
    historicalClaim(),
    historicalClaim(),
  ]),
  [111]
);

console.log("Repeated historical awards deduplicated: PASS");

assert.deepEqual(
  detect([
    historicalClaim({ claimingTeamId: 119 }),
    historicalClaim({ claimingTeamId: 110 }),
    historicalClaim(),
  ]),
  [110, 111, 119]
);

console.log("Multiple restricted organizations detected: PASS");

assert.deepEqual(
  detect([historicalClaim()], [119]),
  []
);

console.log("Nonclaiming organizations excluded: PASS");

assert.throws(
  () => detect([
    historicalClaim({ resolvedDate: null }),
  ]),
  /missing its resolution date/
);

console.log("Missing historical award date rejected: PASS");

assert.throws(
  () => detect([
    historicalClaim({ resolvedDate: "2026-12-15" }),
  ]),
  /Invalid historical waiver award date/
);

console.log("Future historical award rejected: PASS");

assert.throws(
  () => detect([
    historicalClaim({ resolvedDate: "2026-07-09" }),
  ]),
  /Invalid historical waiver award date/
);

console.log("Award preceding submission rejected: PASS");

assert.throws(
  () => detect([
    historicalClaim({ resolvedDate: "2026-02-30" }),
  ]),
  /Invalid waiver history date/
);

console.log("Invalid calendar date rejected: PASS");

assert.throws(
  () => detect([], [111, 111]),
  /Duplicate claiming organizations/
);

console.log("Duplicate claiming organizations rejected: PASS");

assert.throws(
  () => getRepeatWaiverClaimRestrictions(
    universe, 100, [111], "2026-12-15"
  ),
  /Reporting period cannot begin in the future/
);

console.log("Future reporting period rejected: PASS");

assert.throws(
  () => getRepeatWaiverClaimRestrictions(
    universe, 999, [111], reportingStart
  ),
  /Player not found/
);

console.log("Unknown player rejected: PASS");

assert.throws(
  () => detect([], [121]),
  /Claiming organization not found/
);

console.log("Missing claiming organization rejected: PASS");

const claims = [
  historicalClaim(),
  historicalClaim({ claimingTeamId: 119 }),
];

const beforeClaims = structuredClone(claims);
const beforeUniverse = structuredClone(universe);

detect(claims);

assert.deepEqual(claims, beforeClaims);
assert.deepEqual(universe, beforeUniverse);

console.log("Original universe and claim history preserved: PASS");

console.log("\nREPEAT WAIVER CLAIM HISTORY TESTS: PASS");
