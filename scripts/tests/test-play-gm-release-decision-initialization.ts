import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { validateReleaseWaiverClaim } from "../../src/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
import { selectWinningReleaseWaiverClaim } from "../../src/lib/play-gm/selectWinningReleaseWaiverClaim";
import { initializeReleaseWaiverPlayerDecision } from "../../src/lib/play-gm/initializeReleaseWaiverPlayerDecision";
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

test("Single claim initializes player decision", u => {
  const result = initialize(single(u));

  assert.equal(
    result.releaseWaiverRecords![0].status,
    "awaiting-player-decision"
  );
});

test("Player decision correctly initialized", u => {
  const result = initialize(single(u));
  const record = result.releaseWaiverRecords![0];

  assert.equal(record.claimingTeamId, 121);
  assert.equal(record.playerDecision, "pending");
  assert.equal(record.playerDecisionDate, null);
  assert.equal(record.resolvedDate, null);
});

test("Winning claim marked selected", u => {
  const result = initialize(single(u));

  assert.equal(
    result.releaseWaiverClaims![0].status,
    "selected"
  );

  assert.equal(
    result.releaseWaiverClaims![0].resolvedDate,
    null
  );
});

test("Highest priority competing claim selected", u => {
  const result = initialize(competing(u));

  assert.equal(
    result.releaseWaiverRecords![0].claimingTeamId,
    121
  );

  assert.equal(
    result.releaseWaiverClaims!.find(
      c => c.claimingTeamId === 121
    )!.status,
    "selected"
  );
});

test("Losing claim marked unsuccessful", u => {
  const result = initialize(competing(u));

  const losing = result.releaseWaiverClaims!.find(
    c => c.claimingTeamId === 111
  )!;

  assert.equal(losing.status, "unsuccessful");
  assert.equal(losing.resolvedDate, "2026-11-15");
});

test("Higher priority later claim selected", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 95, losses: 67 },
    { teamId: 111, season: 2026, wins: 65, losses: 97 },
  ];

  const result = initialize(before);

  assert.equal(
    result.releaseWaiverRecords![0].claimingTeamId,
    111
  );
});

test("Historical tiebreaker determines selected claim", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
    { teamId: 121, season: 2025, wins: 90, losses: 72 },
    { teamId: 111, season: 2025, wins: 70, losses: 92 },
  ];

  assert.equal(
    initialize(before).releaseWaiverRecords![0].claimingTeamId,
    111
  );
});

test("Unresolved priority tie prevents initialization", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
  ];

  assert.throws(
    () => initialize(before),
    /priority remains unresolved/
  );
});

test("Missing standings prevent initialization", u => {
  const before = competing(u);
  before.teamStandings = [];

  assert.throws(
    () => initialize(before),
    /Missing reference season standings/
  );
});

test("Unclaimed release waivers require clearance", u => {
  const before = closed(placed(u));

  assert.throws(
    () => initialize(before),
    /require clearance/
  );
});

test("Premature initialization rejected", u => {
  const before = claim(placed(u));

  assert.throws(
    () => initialize(before),
    /claim window has not closed/
  );
});

test("Initialization on waiver deadline rejected", u => {
  const before = claim(placed(u));
  before.currentDate = "2026-11-14";

  assert.throws(() => initialize(before));
});

test("Duplicate initialization prevented", u => {
  const result = initialize(single(u));

  assert.throws(() => initialize(result));
});

test("Additional claims prevented after selection", u => {
  const result = initialize(single(u));

  assert.throws(() => claim(result, 111));
});

test("Unclaimed clearance prevented after selection", u => {
  const result = initialize(single(u));

  assert.throws(() =>
    clearReleaseWaivers(result, recordId(result))
  );
});

test("Player ownership preserved", u => {
  const result = initialize(competing(u));

  assert.equal(result.players[0].organizationId, 147);
  assert.deepEqual(result.teams[0].playerIds, [1001]);
  assert.deepEqual(result.teams[1].playerIds, []);
  assert.deepEqual(result.teams[2].playerIds, []);
});

test("Player roster and contract information preserved", u => {
  const before = competing(u);
  const result = initialize(before);

  assert.deepEqual(result.players, before.players);
});

test("Organization payrolls preserved", u => {
  const before = competing(u);
  const result = initialize(before);

  assert.deepEqual(result.teams, before.teams);
});

test("Unknown salary and payroll preserved", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  const result = initialize(single(u));

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.teams[0].payrollKnown, false);
});

test("Linked DFA record remains unresolved", u => {
  const before = competing(u);
  const result = initialize(before);

  assert.deepEqual(result.dfaRecords, before.dfaRecords);
  assert.equal(
    result.dfaRecords![0].status,
    "on-release-waivers"
  );
});

test("Original waiver dates preserved", u => {
  const before = single(u);
  const result = initialize(before);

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

test("Claim identifiers and submission dates preserved", u => {
  const before = competing(u);
  const result = initialize(before);

  assert.deepEqual(
    result.releaseWaiverClaims!.map(c => ({
      id: c.id,
      claimDate: c.claimDate,
    })),
    before.releaseWaiverClaims!.map(c => ({
      id: c.id,
      claimDate: c.claimDate,
    }))
  );
});

test("Selection transaction correctly recorded", u => {
  const before = competing(u);
  const result = initialize(before);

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
    /Player decision pending/
  );
});

test("Existing transaction history preserved", u => {
  const before = competing(u);
  const result = initialize(before);

  assert.deepEqual(
    result.transactions.slice(0, -1),
    before.transactions
  );
});

test("Original universe preserved after initialization", u => {
  const before = competing(u);
  const original = structuredClone(before);

  initialize(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejected initialization", u => {
  const before = claim(placed(u));
  const original = structuredClone(before);

  assert.throws(() => initialize(before));

  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER DECISION INITIALIZATION TESTS: PASS"
);
