import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";
import { migrateDFADeadlines } from "../../src/lib/play-gm/migrateDFADeadlines";

function record(
  overrides: Partial<GMDFARecord> = {}
): GMDFARecord {
  return {
    id: crypto.randomUUID(),
    playerId: 100,
    teamId: 147,
    designationDate: "2026-12-24",
    resolutionDeadline: "2026-12-31",
    status: "pending",
    waiverStartDate: null,
    waiverDeadline: null,
    resolvedDate: null,
    acquiringTeamId: null,
    salaryMillionsAtDesignation: 8,
    ...overrides,
  };
}

function universe(records?: GMDFARecord[]): GMUniverse {
  return {
    currentDate: "2026-12-28",
    season: 2027,
    teams: [],
    players: [],
    transactions: [],
    dfaRecords: records,
  } as unknown as GMUniverse;
}

const legacy = universe([record()]);
const migrated = migrateDFADeadlines(legacy);

assert.equal(migrated.migrated, true);
assert.equal(migrated.updatedRecords, 1);
assert.equal(
  migrated.universe.dfaRecords![0].resolutionDeadline,
  "2027-01-08"
);

console.log("Legacy holiday deadline corrected: PASS");

const normal = universe([
  record({
    designationDate: "2026-12-11",
    resolutionDeadline: "2026-12-18",
  }),
]);

const unchanged = migrateDFADeadlines(normal);

assert.equal(unchanged.migrated, false);
assert.equal(unchanged.updatedRecords, 0);
assert.equal(unchanged.universe, normal);

console.log("Unaffected deadline preserved: PASS");

const corrected = universe([
  record({
    resolutionDeadline: "2027-01-08",
  }),
]);

assert.equal(
  migrateDFADeadlines(corrected).migrated,
  false
);

console.log("Previously corrected deadline preserved: PASS");

const repeated = migrateDFADeadlines(
  migrated.universe
);

assert.equal(repeated.migrated, false);
assert.equal(repeated.updatedRecords, 0);
assert.equal(repeated.universe, migrated.universe);

console.log("Repeated migration safely skipped: PASS");

const multiple = universe([
  record(),
  record({
    playerId: 101,
    designationDate: "2026-12-18",
    resolutionDeadline: "2026-12-25",
  }),
  record({
    playerId: 102,
    designationDate: "2026-12-11",
    resolutionDeadline: "2026-12-18",
  }),
]);

const multipleResult = migrateDFADeadlines(multiple);

assert.equal(multipleResult.updatedRecords, 2);

assert.deepEqual(
  multipleResult.universe.dfaRecords!.map(
    entry => entry.resolutionDeadline
  ),
  [
    "2027-01-08",
    "2027-01-02",
    "2026-12-18",
  ]
);

console.log("Multiple legacy records migrated correctly: PASS");

const waived = universe([
  record({
    status: "on-waivers",
    waiverStartDate: "2026-12-26",
    waiverDeadline: "2026-12-28",
  }),
]);

const waivedResult = migrateDFADeadlines(waived);

assert.deepEqual(
  waivedResult.universe.dfaRecords![0],
  {
    ...waived.dfaRecords![0],
    resolutionDeadline: "2027-01-08",
  }
);

console.log("Existing waiver information preserved: PASS");

const resolved = universe([
  record({
    status: "claimed",
    resolvedDate: "2026-12-28",
    acquiringTeamId: 111,
  }),
]);

const resolvedResult = migrateDFADeadlines(resolved);

assert.deepEqual(
  resolvedResult.universe.dfaRecords![0],
  {
    ...resolved.dfaRecords![0],
    resolutionDeadline: "2027-01-08",
  }
);

console.log("Historical resolution information preserved: PASS");

assert.equal(
  migrateDFADeadlines(universe()).migrated,
  false
);

console.log("Legacy universe without DFA records supported: PASS");

assert.equal(
  migrateDFADeadlines(universe([])).migrated,
  false
);

console.log("Empty DFA records supported: PASS");

assert.throws(
  () => migrateDFADeadlines(
    universe([
      record({
        resolutionDeadline: "2027-01-15",
      }),
    ])
  ),
  /Unrecognized DFA deadline/
);

console.log("Unexpected deadline discrepancy rejected: PASS");

assert.throws(
  () => migrateDFADeadlines(
    universe([
      record({
        designationDate: "2026-02-30",
      }),
    ])
  ),
  /Invalid designation date/
);

console.log("Invalid designation date rejected: PASS");

const original = universe([record()]);
const before = structuredClone(original);

migrateDFADeadlines(original);

assert.deepEqual(original, before);

console.log("Original franchise universe preserved: PASS");

assert.equal(migrated.universe.players, legacy.players);
assert.equal(migrated.universe.teams, legacy.teams);
assert.equal(
  migrated.universe.transactions,
  legacy.transactions
);

console.log("Unrelated franchise information preserved: PASS");

console.log("\nDFA DEADLINE MIGRATION TESTS: PASS");
