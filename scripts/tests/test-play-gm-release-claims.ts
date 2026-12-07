import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { validateReleaseWaiverClaim } from "../../src/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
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
  u.teams.push(
    {
      id: 121,
      name: "New York Mets",
      abbreviation: "NYM",
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 120,
      payrollKnown: true,
    }
  );

  return place(u);
}

function recordId(u: GMUniverse): string {
  return u.releaseWaiverRecords![0].id;
}

function validate(u: GMUniverse, teamId = 121) {
  return validateReleaseWaiverClaim(
    u,
    recordId(u),
    teamId
  );
}

function claim(u: GMUniverse, teamId = 121) {
  return submitReleaseWaiverClaim(
    u,
    recordId(u),
    teamId
  );
}

test("Eligible organization can submit claim", u => {
  const before = placed(u);
  assert.equal(validate(before).valid, true);

  const result = claim(before);
  assert.equal(result.releaseWaiverClaims!.length, 1);
});

test("Claim record correctly initialized", u => {
  const before = placed(u);
  const result = claim(before);
  const entry = result.releaseWaiverClaims![0];

  assert.ok(entry.id);
  assert.equal(entry.releaseWaiverRecordId, recordId(before));
  assert.equal(entry.playerId, 1001);
  assert.equal(entry.originatingTeamId, 147);
  assert.equal(entry.claimingTeamId, 121);
  assert.equal(entry.claimDate, before.currentDate);
  assert.equal(entry.status, "pending");
  assert.equal(entry.resolvedDate, null);
});

test("Competing organizations can submit claims", u => {
  const result = claim(claim(placed(u)), 111);

  assert.equal(result.releaseWaiverClaims!.length, 2);
  assert.deepEqual(
    result.releaseWaiverClaims!.map(c => c.claimingTeamId),
    [121, 111]
  );
});

test("Duplicate organization claim rejected", u => {
  const before = claim(placed(u));

  assert.equal(validate(before).valid, false);
  assert.throws(() => claim(before));
});

test("Originating organization cannot claim own player", u => {
  const before = placed(u);

  assert.equal(validate(before, 147).valid, false);
  assert.throws(() => claim(before, 147));
});

test("Unknown claiming organization rejected", u => {
  const before = placed(u);

  assert.equal(validate(before, 999).valid, false);
  assert.throws(() => claim(before, 999));
});

test("Unknown release waiver record rejected", u => {
  const before = placed(u);

  assert.equal(
    validateReleaseWaiverClaim(before, "unknown", 121).valid,
    false
  );
});

test("Duplicate release waiver record rejected", u => {
  const before = placed(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  assert.equal(validate(before).valid, false);
});

test("Player ownership preserved", u => {
  const result = claim(placed(u));

  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
  assert.deepEqual(result.teams[1].playerIds, []);
});

test("Player contract and salary preserved", u => {
  const before = placed(u);
  const result = claim(before);

  assert.deepEqual(result.players, before.players);
});

test("Organization payrolls preserved", u => {
  const before = placed(u);
  const result = claim(before);

  assert.deepEqual(result.teams, before.teams);
});

test("Unknown salary and payroll preserved", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  const result = claim(placed(u));

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.teams[0].payrollKnown, false);
});

test("Claim transaction correctly recorded", u => {
  const result = claim(placed(u));
  const transaction = result.transactions[1];

  assert.equal(result.transactions.length, 2);
  assert.ok(transaction.id);
  assert.equal(transaction.type, "roster-move");
  assert.equal(transaction.date, "2026-11-12");
  assert.deepEqual(transaction.teamIds, [121, 147]);
  assert.deepEqual(transaction.playerIds, [1001]);
  assert.match(
    transaction.description,
    /unconditional release waiver claim/
  );
});

test("Existing transaction history preserved", u => {
  const before = placed(u);
  const result = claim(before);

  assert.deepEqual(
    result.transactions[0],
    before.transactions[0]
  );
});

test("Release waiver record remains active", u => {
  const before = placed(u);
  const result = claim(before);

  assert.deepEqual(
    result.releaseWaiverRecords,
    before.releaseWaiverRecords
  );
});

test("DFA record remains unresolved", u => {
  const before = placed(u);
  const result = claim(before);

  assert.deepEqual(result.dfaRecords, before.dfaRecords);
});

test("Claim on waiver placement date permitted", u => {
  const before = placed(u);

  assert.equal(validate(before).valid, true);
});

test("Claim on waiver deadline permitted", u => {
  const before = placed(u);
  before.currentDate = "2026-11-14";

  assert.equal(validate(before).valid, true);
});

test("Claim after waiver deadline rejected", u => {
  const before = placed(u);
  before.currentDate = "2026-11-15";

  assert.equal(validate(before).valid, false);
  assert.throws(() => claim(before));
});

test("Claim before waiver placement rejected", u => {
  const before = placed(u);
  before.currentDate = "2026-11-11";

  assert.equal(validate(before).valid, false);
});

test("Invalid calendar date rejected", u => {
  const before = placed(u);
  before.currentDate = "2026-11-31";

  assert.equal(validate(before).valid, false);
});

test("Cleared release waivers cannot receive claims", u => {
  const before = placed(u);
  before.currentDate = "2026-11-15";

  const cleared = clearReleaseWaivers(
    before,
    recordId(before)
  );

  assert.equal(validate(cleared).valid, false);
});

test("Existing claims prevent unclaimed clearance", u => {
  const before = claim(placed(u));
  before.currentDate = "2026-11-15";

  assert.throws(
    () => clearReleaseWaivers(before, recordId(before)),
    /claims require resolution/
  );
});

test("Incorrect player ownership rejected", u => {
  const before = placed(u);
  before.players[0].organizationId = 121;

  assert.equal(validate(before).valid, false);
});

test("Missing originating roster membership rejected", u => {
  const before = placed(u);
  before.teams[0].playerIds = [];

  assert.equal(validate(before).valid, false);
});

test("Duplicate receiving roster membership rejected", u => {
  const before = placed(u);
  before.teams[1].playerIds = [1001];

  assert.equal(validate(before).valid, false);
});

test("Invalid active roster status rejected", u => {
  const before = placed(u);
  before.players[0].onActiveRoster = true;

  assert.equal(validate(before).valid, false);
});

test("Missing linked DFA record rejected", u => {
  const before = placed(u);
  before.dfaRecords = [];

  assert.equal(validate(before).valid, false);
});

test("Inconsistent linked DFA status rejected", u => {
  const before = placed(u);
  before.dfaRecords![0].status = "pending";

  assert.equal(validate(before).valid, false);
});

test("Existing player decision prevents additional claims", u => {
  const before = placed(u);
  before.releaseWaiverRecords![0].playerDecision = "accepted";

  assert.equal(validate(before).valid, false);
});

test("Invalid existing claim rejected", u => {
  const before = claim(placed(u));
  before.releaseWaiverClaims![0].playerId = 999;

  assert.equal(validate(before, 111).valid, false);
});

test("Duplicate existing claims rejected", u => {
  const before = claim(placed(u));

  before.releaseWaiverClaims!.push({
    ...before.releaseWaiverClaims![0],
  });

  assert.equal(validate(before, 111).valid, false);
});

test("Original universe preserved after claim", u => {
  const before = placed(u);
  const original = structuredClone(before);

  claim(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejected claim", u => {
  const before = placed(u);
  const original = structuredClone(before);

  assert.throws(() => claim(before, 147));
  assert.deepEqual(before, original);
});

console.log("\nRELEASE WAIVER CLAIM TESTS: PASS");
