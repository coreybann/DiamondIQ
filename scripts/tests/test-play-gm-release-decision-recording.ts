import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { validateReleaseWaiverClaim } from "../../src/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
import { selectWinningReleaseWaiverClaim } from "../../src/lib/play-gm/selectWinningReleaseWaiverClaim";
import { initializeReleaseWaiverPlayerDecision } from "../../src/lib/play-gm/initializeReleaseWaiverPlayerDecision";
import {
  validateReleaseWaiverPlayerDecision,
  type ReleaseWaiverPlayerDecision,
} from "../../src/lib/play-gm/validateReleaseWaiverPlayerDecision";
import { recordReleaseWaiverPlayerDecision } from "../../src/lib/play-gm/recordReleaseWaiverPlayerDecision";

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


function closed(u: GMUniverse): GMUniverse {
  return {
    ...u,
    currentDate: "2026-11-15",
  };
}

function select(
  u: GMUniverse,
  openingDate = "2026-03-26"
) {
  return selectWinningReleaseWaiverClaim(
    u,
    recordId(u),
    openingDate
  );
}


function initialize(u: GMUniverse): GMUniverse {
  return initializeReleaseWaiverPlayerDecision(
    u,
    recordId(u),
    "2026-03-26"
  );
}

function single(u: GMUniverse): GMUniverse {
  return closed(claim(placed(u)));
}

function competing(u: GMUniverse): GMUniverse {
  const result = closed(claim(claim(placed(u)), 111));

  result.teamStandings = [
    { teamId: 121, season: 2026, wins: 70, losses: 92 },
    { teamId: 111, season: 2026, wins: 90, losses: 72 },
  ];

  return result;
}


function ready(u: GMUniverse): GMUniverse {
  return initialize(competing(u));
}

function decision(
  u: GMUniverse,
  value: ReleaseWaiverPlayerDecision = "accepted"
) {
  return validateReleaseWaiverPlayerDecision(
    u,
    recordId(u),
    value
  );
}

function invalid(
  u: GMUniverse,
  value: ReleaseWaiverPlayerDecision = "accepted"
) {
  const result = decision(u, value);

  assert.equal(result.valid, false);
  assert.ok(result.reason);
  assert.equal(result.playerId, null);
  assert.equal(result.claimingTeamId, null);
  assert.equal(result.winningClaimId, null);
}


function record(
  u: GMUniverse,
  value: ReleaseWaiverPlayerDecision = "accepted"
): GMUniverse {
  return recordReleaseWaiverPlayerDecision(
    u,
    recordId(u),
    value
  );
}

test("Player acceptance successfully recorded", u => {
  const result = record(ready(u));

  assert.equal(
    result.releaseWaiverRecords![0].playerDecision,
    "accepted"
  );
});

test("Player rejection successfully recorded", u => {
  const result = record(ready(u), "rejected");

  assert.equal(
    result.releaseWaiverRecords![0].playerDecision,
    "rejected"
  );
});

test("Acceptance decision date recorded", u => {
  const result = record(ready(u));

  assert.equal(
    result.releaseWaiverRecords![0].playerDecisionDate,
    "2026-11-15"
  );
});

test("Rejection decision date recorded", u => {
  const result = record(ready(u), "rejected");

  assert.equal(
    result.releaseWaiverRecords![0].playerDecisionDate,
    "2026-11-15"
  );
});

test("Acceptance remains pending final acquisition", u => {
  const result = record(ready(u));
  const entry = result.releaseWaiverRecords![0];

  assert.equal(entry.status, "awaiting-player-decision");
  assert.equal(entry.resolvedDate, null);
});

test("Rejection remains pending final release", u => {
  const result = record(ready(u), "rejected");
  const entry = result.releaseWaiverRecords![0];

  assert.equal(entry.status, "awaiting-player-decision");
  assert.equal(entry.resolvedDate, null);
});

test("Selected organization preserved", u => {
  const result = record(ready(u));

  assert.equal(
    result.releaseWaiverRecords![0].claimingTeamId,
    121
  );
});

test("Acceptance preserves player ownership", u => {
  const result = record(ready(u));

  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
  assert.deepEqual(result.teams[1].playerIds, []);
});

test("Rejection preserves player ownership", u => {
  const result = record(ready(u), "rejected");

  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
  assert.deepEqual(result.teams[1].playerIds, []);
});

test("Acceptance preserves player roster and contract data", u => {
  const before = ready(u);
  const result = record(before);

  assert.deepEqual(result.players, before.players);
});

test("Rejection preserves player roster and contract data", u => {
  const before = ready(u);
  const result = record(before, "rejected");

  assert.deepEqual(result.players, before.players);
});

test("Acceptance preserves organization payrolls", u => {
  const before = ready(u);
  const result = record(before);

  assert.deepEqual(result.teams, before.teams);
});

test("Rejection preserves organization payrolls", u => {
  const before = ready(u);
  const result = record(before, "rejected");

  assert.deepEqual(result.teams, before.teams);
});

test("Unknown salary and payroll preserved", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  const result = record(ready(u));

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.teams[0].payrollKnown, false);
});

test("Acceptance preserves selected and unsuccessful claims", u => {
  const before = ready(u);
  const result = record(before);

  assert.deepEqual(
    result.releaseWaiverClaims,
    before.releaseWaiverClaims
  );
});

test("Rejection preserves selected and unsuccessful claims", u => {
  const before = ready(u);
  const result = record(before, "rejected");

  assert.deepEqual(
    result.releaseWaiverClaims,
    before.releaseWaiverClaims
  );
});

test("Acceptance preserves unresolved DFA record", u => {
  const before = ready(u);
  const result = record(before);

  assert.deepEqual(result.dfaRecords, before.dfaRecords);
});

test("Rejection preserves unresolved DFA record", u => {
  const before = ready(u);
  const result = record(before, "rejected");

  assert.deepEqual(result.dfaRecords, before.dfaRecords);
});

test("Acceptance transaction correctly recorded", u => {
  const before = ready(u);
  const result = record(before);

  assert.equal(
    result.transactions.length,
    before.transactions.length + 1
  );

  const transaction =
    result.transactions[result.transactions.length - 1];

  assert.ok(transaction.id);
  assert.equal(transaction.type, "roster-move");
  assert.equal(transaction.date, "2026-11-15");
  assert.deepEqual(transaction.teamIds, [147, 121]);
  assert.deepEqual(transaction.playerIds, [1001]);

  assert.match(
    transaction.description,
    /accepted the unconditional release waiver assignment/
  );

  assert.match(
    transaction.description,
    /Acquisition pending/
  );
});

test("Rejection transaction correctly recorded", u => {
  const before = ready(u);
  const result = record(before, "rejected");

  assert.equal(
    result.transactions.length,
    before.transactions.length + 1
  );

  const transaction =
    result.transactions[result.transactions.length - 1];

  assert.ok(transaction.id);
  assert.equal(transaction.type, "roster-move");
  assert.equal(transaction.date, "2026-11-15");
  assert.deepEqual(transaction.teamIds, [147, 121]);
  assert.deepEqual(transaction.playerIds, [1001]);

  assert.match(
    transaction.description,
    /rejected the unconditional release waiver assignment/
  );

  assert.match(
    transaction.description,
    /Release resolution pending/
  );
});

test("Existing transaction history preserved", u => {
  const before = ready(u);
  const result = record(before);

  assert.deepEqual(
    result.transactions.slice(0, -1),
    before.transactions
  );
});

test("Original waiver dates preserved", u => {
  const before = ready(u);
  const result = record(before);

  const original = before.releaseWaiverRecords![0];
  const updated = result.releaseWaiverRecords![0];

  assert.equal(
    updated.waiverStartDate,
    original.waiverStartDate
  );

  assert.equal(
    updated.waiverDeadline,
    original.waiverDeadline
  );
});

test("Duplicate acceptance prevented", u => {
  const result = record(ready(u));

  assert.throws(() => record(result));
});

test("Duplicate rejection prevented", u => {
  const result = record(ready(u), "rejected");

  assert.throws(() => record(result, "rejected"));
});

test("Accepted decision cannot be reversed", u => {
  const result = record(ready(u));

  assert.throws(() => record(result, "rejected"));
});

test("Rejected decision cannot be reversed", u => {
  const result = record(ready(u), "rejected");

  assert.throws(() => record(result));
});

test("Decision before winning claim selection rejected", u => {
  assert.throws(() => record(single(u)));
});

test("Invalid decision value rejected", u => {
  assert.throws(() =>
    record(
      ready(u),
      "pending" as ReleaseWaiverPlayerDecision
    )
  );
});

test("Unknown release waiver record rejected", u => {
  assert.throws(() =>
    recordReleaseWaiverPlayerDecision(
      ready(u),
      "unknown",
      "accepted"
    )
  );
});

test("Missing selected claim prevents recording", u => {
  const before = ready(u);
  before.releaseWaiverClaims = [];

  assert.throws(() => record(before));
});

test("Incorrect player ownership prevents recording", u => {
  const before = ready(u);
  before.players[0].organizationId = 121;

  assert.throws(() => record(before));
});

test("Original universe preserved after acceptance", u => {
  const before = ready(u);
  const original = structuredClone(before);

  record(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejection", u => {
  const before = ready(u);
  const original = structuredClone(before);

  record(before, "rejected");

  assert.deepEqual(before, original);
});

test("Original universe preserved after invalid recording", u => {
  const before = ready(u);
  before.releaseWaiverClaims = [];

  const original = structuredClone(before);

  assert.throws(() => record(before));
  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER DECISION RECORDING TESTS: PASS"
);
