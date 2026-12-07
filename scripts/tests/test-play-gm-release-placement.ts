import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";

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

test("Eligible DFA player enters release waivers", u => {
  const result = place(u);
  assert.equal(
    result.dfaRecords![0].status,
    "on-release-waivers"
  );
  assert.equal(result.releaseWaiverRecords!.length, 1);
});

test("Release waiver record correctly initialized", u => {
  const record = place(u).releaseWaiverRecords![0];

  assert.ok(record.id);
  assert.equal(record.dfaRecordId, "dfa-1");
  assert.equal(record.playerId, 1001);
  assert.equal(record.originatingTeamId, 147);
  assert.equal(record.status, "on-release-waivers");
  assert.equal(record.waiverStartDate, "2026-11-12");
  assert.equal(record.waiverDeadline, "2026-11-14");
  assert.equal(record.claimingTeamId, null);
  assert.equal(record.playerDecision, null);
  assert.equal(record.playerDecisionDate, null);
  assert.equal(record.resolvedDate, null);
});

test("Player ownership preserved", u => {
  const result = place(u);
  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
});

test("Player roster status preserved", u => {
  const player = place(u).players[0];

  assert.equal(
    player.rosterStatus,
    "designated-for-assignment"
  );
  assert.equal(player.onFortyMan, false);
  assert.equal(player.onActiveRoster, false);
});

test("Player financial and contract data preserved", u => {
  const result = place(u);
  assert.deepEqual(result.players, u.players);
});

test("Organization payroll preserved", u => {
  const result = place(u);
  assert.deepEqual(result.teams, u.teams);
});

test("Unknown salary and payroll preserved", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;
  u.dfaRecords![0].salaryMillionsAtDesignation = null;

  const result = place(u);

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.teams[0].payrollKnown, false);
  assert.equal(
    result.dfaRecords![0].salaryMillionsAtDesignation,
    null
  );
});

test("Release waiver transaction recorded", u => {
  const result = place(u);
  const transaction = result.transactions[0];

  assert.equal(result.transactions.length, 1);
  assert.ok(transaction.id);
  assert.equal(transaction.type, "roster-move");
  assert.equal(transaction.date, u.currentDate);
  assert.deepEqual(transaction.teamIds, [147]);
  assert.deepEqual(transaction.playerIds, [1001]);
  assert.match(
    transaction.description,
    /unconditional release waivers/
  );
});

test("Existing transaction history preserved", u => {
  const first = place(u);

  u.transactions = [...first.transactions];

  const result = place(u);

  assert.equal(result.transactions.length, 2);
  assert.deepEqual(
    result.transactions[0],
    u.transactions[0]
  );
});

test("Duplicate placement prevented", u => {
  const result = place(u);
  assert.throws(() => place(result));
});

test("Existing release waiver record prevents duplication", u => {
  const result = place(u);
  u.releaseWaiverRecords = result.releaseWaiverRecords;

  assert.throws(
    () => place(u),
    /Duplicate or unresolved release waiver record/
  );
});

test("Other organization cannot initiate release waivers", u => {
  assert.throws(() => place(u, "2026-11-14", 121));
});

test("Unknown DFA record rejected", u => {
  assert.throws(
    () => place(u, "2026-11-14", 147, "unknown")
  );
});

test("Active outright waivers protected", u => {
  u.dfaRecords![0].status = "on-waivers";
  assert.throws(() => place(u));
});

test("Cleared outright waiver history preserved", u => {
  const record = u.dfaRecords![0];

  record.status = "cleared-waivers";
  record.waiverStartDate = "2026-11-10";
  record.waiverDeadline = "2026-11-12";

  const result = place(u);
  const updated = result.dfaRecords![0];

  assert.equal(updated.status, "on-release-waivers");
  assert.equal(updated.waiverStartDate, "2026-11-10");
  assert.equal(updated.waiverDeadline, "2026-11-12");
});

test("Invalid waiver deadline rejected", u => {
  assert.throws(() => place(u, "2026-11-31"));
  assert.throws(() => place(u, "11/14/2026"));
});

test("Same-day waiver deadline rejected", u => {
  assert.throws(() => place(u, u.currentDate));
});

test("Past waiver deadline rejected", u => {
  assert.throws(() => place(u, "2026-11-11"));
});

test("Waiver deadline beyond DFA deadline rejected", u => {
  assert.throws(() => place(u, "2026-11-18"));
});

test("Waiver deadline matching DFA deadline permitted", u => {
  const result = place(u, "2026-11-17");

  assert.equal(
    result.releaseWaiverRecords![0].waiverDeadline,
    "2026-11-17"
  );
});

test("Placement on DFA resolution deadline rejected", u => {
  u.currentDate = "2026-11-17";
  assert.throws(() => place(u, "2026-11-18"));
});

test("Expired DFA record rejected", u => {
  u.currentDate = "2026-11-18";
  assert.throws(() => place(u, "2026-11-20"));
});

test("Resolved DFA record rejected", u => {
  u.dfaRecords![0].status = "released";
  assert.throws(() => place(u));
});

test("Original universe preserved after placement", u => {
  const original = structuredClone(u);
  place(u);
  assert.deepEqual(u, original);
});

test("Original universe preserved after rejected placement", u => {
  const original = structuredClone(u);

  assert.throws(() => place(u, "2026-11-18"));
  assert.deepEqual(u, original);
});

console.log("\nRELEASE WAIVER PLACEMENT TESTS: PASS");
