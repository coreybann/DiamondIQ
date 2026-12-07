import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { clearReleaseWaivers } from "../../src/lib/play-gm/clearReleaseWaivers";

function fixture(): GMUniverse {
  return {
    currentDate: "2026-11-12",
    season: 2026,
    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [1001],
      payrollMillions: 10,
      payrollKnown: true,
    }],
    players: [{
      id: 1001,
      name: "Test Player",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 10,
      salaryType: "listed",
    }],
    transactions: [],
    dfaRecords: [{
      id: "dfa-1",
      playerId: 1001,
      teamId: 147,
      designationDate: "2026-11-10",
      resolutionDeadline: "2026-11-17",
      status: "pending",
      waiverStartDate: null,
      waiverDeadline: null,
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 10,
    }],
  } as unknown as GMUniverse;
}

function test(
  name: string,
  run: (u: GMUniverse) => void
) {
  run(fixture());
  console.log(`${name}: PASS`);
}


function place(
  u: GMUniverse,
  deadline = "2026-11-14",
  teamId = 147,
  recordId = "dfa-1"
) {
  return placeDFAPlayerOnReleaseWaivers(
    u,
    teamId,
    recordId,
    deadline
  );
}


function placed(u: GMUniverse): GMUniverse {
  const result = place(u);
  return {
    ...result,
    currentDate: "2026-11-15",
  };
}

function clear(u: GMUniverse): GMUniverse {
  return clearReleaseWaivers(
    u,
    u.releaseWaiverRecords![0].id
  );
}

test("Unclaimed release waivers successfully cleared", u => {
  const result = clear(placed(u));

  assert.equal(
    result.releaseWaiverRecords![0].status,
    "cleared-release-waivers"
  );
});

test("DFA remains unresolved after clearance", u => {
  const result = clear(placed(u));
  const record = result.dfaRecords![0];

  assert.equal(record.status, "on-release-waivers");
  assert.equal(record.resolvedDate, null);
  assert.equal(record.acquiringTeamId, null);
});

test("Player ownership preserved", u => {
  const result = clear(placed(u));

  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
});

test("Player roster and contract data preserved", u => {
  const before = placed(u);
  const result = clear(before);

  assert.deepEqual(result.players, before.players);
});

test("Organization payroll preserved", u => {
  const before = placed(u);
  const result = clear(before);

  assert.deepEqual(result.teams, before.teams);
});

test("Unknown salary and payroll preserved", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  const result = clear(placed(u));

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.teams[0].payrollKnown, false);
});

test("Clearance transaction correctly recorded", u => {
  const result = clear(placed(u));
  const transaction = result.transactions[1];

  assert.equal(result.transactions.length, 2);
  assert.ok(transaction.id);
  assert.equal(transaction.type, "roster-move");
  assert.equal(transaction.date, "2026-11-15");
  assert.deepEqual(transaction.teamIds, [147]);
  assert.deepEqual(transaction.playerIds, [1001]);
  assert.match(
    transaction.description,
    /cleared unconditional release waivers/
  );
});

test("Existing transaction history preserved", u => {
  const before = placed(u);
  const result = clear(before);

  assert.deepEqual(
    result.transactions[0],
    before.transactions[0]
  );
});

test("Premature clearance rejected", u => {
  const before = placed(u);
  before.currentDate = "2026-11-13";

  assert.throws(
    () => clear(before),
    /claim window has not closed/
  );
});

test("Clearance on waiver deadline rejected", u => {
  const before = placed(u);
  before.currentDate = "2026-11-14";

  assert.throws(
    () => clear(before),
    /claim window has not closed/
  );
});

test("Duplicate clearance prevented", u => {
  const result = clear(placed(u));

  assert.throws(() => clear(result));
});

test("Unknown release waiver record rejected", u => {
  assert.throws(
    () => clearReleaseWaivers(placed(u), "unknown")
  );
});

test("Duplicate release waiver record rejected", u => {
  const before = placed(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  assert.throws(() => clear(before));
});

test("Multiple unresolved release waivers rejected", u => {
  const before = placed(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
    id: "duplicate-release",
  });

  assert.throws(() => clear(before));
});

test("Missing linked DFA record rejected", u => {
  const before = placed(u);
  before.dfaRecords = [];

  assert.throws(() => clear(before));
});

test("Duplicate linked DFA record rejected", u => {
  const before = placed(u);

  before.dfaRecords!.push({
    ...before.dfaRecords![0],
  });

  assert.throws(() => clear(before));
});

test("Inconsistent DFA status rejected", u => {
  const before = placed(u);
  before.dfaRecords![0].status = "pending";

  assert.throws(() => clear(before));
});

test("Incorrect player ownership rejected", u => {
  const before = placed(u);
  before.players[0].organizationId = 121;

  assert.throws(() => clear(before));
});

test("Missing organization membership rejected", u => {
  const before = placed(u);
  before.teams[0].playerIds = [];

  assert.throws(() => clear(before));
});

test("Invalid active roster status rejected", u => {
  const before = placed(u);
  before.players[0].onActiveRoster = true;

  assert.throws(() => clear(before));
});

test("Existing claim information protected", u => {
  const before = placed(u);
  before.releaseWaiverRecords![0].claimingTeamId = 121;

  assert.throws(() => clear(before));
});

test("Existing player decision protected", u => {
  const before = placed(u);
  before.releaseWaiverRecords![0].playerDecision = "accepted";

  assert.throws(() => clear(before));
});

test("Resolved release record rejected", u => {
  const before = placed(u);
  before.releaseWaiverRecords![0].status = "released";

  assert.throws(() => clear(before));
});

test("Invalid waiver calendar rejected", u => {
  const before = placed(u);
  before.releaseWaiverRecords![0].waiverDeadline =
    "2026-11-31";

  assert.throws(() => clear(before));
});

test("Waiver deadline exceeding DFA deadline rejected", u => {
  const before = placed(u);

  before.releaseWaiverRecords![0].waiverDeadline =
    "2026-11-18";

  before.currentDate = "2026-11-19";

  assert.throws(() => clear(before));
});

test("Release waiver history preserved", u => {
  const before = placed(u);
  const result = clear(before);

  assert.deepEqual(
    result.releaseWaiverRecords![0],
    {
      ...before.releaseWaiverRecords![0],
      status: "cleared-release-waivers",
    }
  );
});

test("Original universe preserved after clearance", u => {
  const before = placed(u);
  const original = structuredClone(before);

  clear(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejected clearance", u => {
  const before = placed(u);
  before.currentDate = "2026-11-14";

  const original = structuredClone(before);

  assert.throws(() => clear(before));
  assert.deepEqual(before, original);
});

console.log("\nRELEASE WAIVER CLEARANCE TESTS: PASS");
