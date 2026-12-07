import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { validateReleaseWaiverClaim } from "../../src/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
import { selectWinningReleaseWaiverClaim } from "../../src/lib/play-gm/selectWinningReleaseWaiverClaim";
import { selectWinningWaiverClaim } from "../../src/lib/play-gm/selectWinningWaiverClaim";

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

test("No claims correctly identified", u => {
  const result = select(closed(placed(u)));

  assert.equal(result.status, "no-claims");
  assert.equal(result.winningTeamId, null);
  assert.equal(result.winningClaimId, null);
  assert.deepEqual(result.claimingTeamIds, []);
});

test("Single claiming organization selected", u => {
  const before = closed(claim(placed(u)));
  const result = select(before);

  assert.equal(result.status, "winner");
  assert.equal(result.winningTeamId, 121);
  assert.equal(
    result.winningClaimId,
    before.releaseWaiverClaims![0].id
  );
});

test("Selection identifies linked records", u => {
  const before = closed(claim(placed(u)));
  const result = select(before);

  assert.equal(result.releaseRecordId, recordId(before));
  assert.equal(result.dfaRecordId, "dfa-1");
  assert.equal(result.playerId, 1001);
});

test("Current season priority correctly selected", u => {
  const result = select(closed(claim(placed(u))));

  assert.equal(result.referenceSeason, 2026);
  assert.equal(result.referencePeriod, "current-season");
});

test("Previous season priority correctly selected", u => {
  u.season = 2027;

  const result = select(
    closed(claim(placed(u))),
    "2027-04-01"
  );

  assert.equal(result.referenceSeason, 2026);
  assert.equal(result.referencePeriod, "previous-season");
});

test("Delayed processing preserves reference period", u => {
  const before = closed(claim(placed(u)));
  const original = select(before);

  before.currentDate = "2026-12-01";

  const delayed = select(before);

  assert.equal(
    delayed.referenceSeason,
    original.referenceSeason
  );
  assert.equal(
    delayed.winningTeamId,
    original.winningTeamId
  );
});

test("Premature selection rejected", u => {
  const before = claim(placed(u));

  assert.throws(
    () => select(before),
    /claim window has not closed/
  );
});

test("Selection on waiver deadline rejected", u => {
  const before = claim(placed(u));
  before.currentDate = "2026-11-14";

  assert.throws(
    () => select(before),
    /claim window has not closed/
  );
});

test("Unknown release waiver record rejected", u => {
  const before = closed(claim(placed(u)));

  assert.throws(() =>
    selectWinningReleaseWaiverClaim(
      before,
      "unknown",
      "2026-03-26"
    )
  );
});

test("Duplicate release waiver record rejected", u => {
  const before = closed(claim(placed(u)));

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  assert.throws(() => select(before));
});

test("Inactive release waiver record rejected", u => {
  const before = closed(claim(placed(u)));

  before.releaseWaiverRecords![0].status =
    "cleared-release-waivers";

  assert.throws(() => select(before));
});

test("Existing player decision protected", u => {
  const before = closed(claim(placed(u)));

  before.releaseWaiverRecords![0].playerDecision =
    "accepted";

  assert.throws(() => select(before));
});

test("Missing linked DFA record rejected", u => {
  const before = closed(claim(placed(u)));
  before.dfaRecords = [];

  assert.throws(() => select(before));
});

test("Inconsistent DFA status rejected", u => {
  const before = closed(claim(placed(u)));
  before.dfaRecords![0].status = "pending";

  assert.throws(() => select(before));
});

test("Incorrect player ownership rejected", u => {
  const before = closed(claim(placed(u)));
  before.players[0].organizationId = 121;

  assert.throws(() => select(before));
});

test("Invalid roster status rejected", u => {
  const before = closed(claim(placed(u)));
  before.players[0].onFortyMan = true;

  assert.throws(() => select(before));
});

test("Duplicate claim identifier rejected", u => {
  const before = closed(claim(claim(placed(u)), 111));

  before.releaseWaiverClaims![1].id =
    before.releaseWaiverClaims![0].id;

  assert.throws(() => select(before));
});

test("Duplicate claiming organization rejected", u => {
  const before = closed(claim(placed(u)));

  before.releaseWaiverClaims!.push({
    ...before.releaseWaiverClaims![0],
    id: "duplicate-claim",
  });

  assert.throws(() => select(before));
});

test("Inconsistent claim player rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].playerId = 999;

  assert.throws(() => select(before));
});

test("Inconsistent originating organization rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].originatingTeamId = 111;

  assert.throws(() => select(before));
});

test("Originating organization claim rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].claimingTeamId = 147;

  assert.throws(() => select(before));
});

test("Unknown claiming organization rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].claimingTeamId = 999;

  assert.throws(() => select(before));
});

test("Previously resolved claim rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].status = "accepted";

  assert.throws(() => select(before));
});

test("Claim submitted before placement rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].claimDate = "2026-11-11";

  assert.throws(() => select(before));
});

test("Claim submitted after deadline rejected", u => {
  const before = closed(claim(placed(u)));
  before.releaseWaiverClaims![0].claimDate = "2026-11-15";

  assert.throws(() => select(before));
});

test("Invalid calendar date rejected", u => {
  const before = closed(claim(placed(u)));
  before.currentDate = "2026-11-31";

  assert.throws(() => select(before));
});

test("Invalid opening date rejected", u => {
  const before = closed(claim(placed(u)));

  assert.throws(() => select(before, "invalid"));
});

test("Selection does not transfer ownership", u => {
  const before = closed(claim(placed(u)));

  select(before);

  assert.equal(before.players[0].organizationId, 147);
  assert.deepEqual(before.teams[0].playerIds, [1001]);
  assert.deepEqual(before.teams[1].playerIds, []);
});

test("Selection does not resolve claims", u => {
  const before = closed(claim(placed(u)));

  select(before);

  assert.equal(
    before.releaseWaiverClaims![0].status,
    "pending"
  );
  assert.equal(
    before.releaseWaiverRecords![0].playerDecision,
    null
  );
});

test("Original universe preserved after selection", u => {
  const before = closed(claim(placed(u)));
  const original = structuredClone(before);

  select(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejected selection", u => {
  const before = claim(placed(u));
  const original = structuredClone(before);

  assert.throws(() => select(before));
  assert.deepEqual(before, original);
});


function competing(u: GMUniverse): GMUniverse {
  const result = closed(claim(claim(placed(u)), 111));

  result.teamStandings = [
    { teamId: 121, season: 2026, wins: 70, losses: 92 },
    { teamId: 111, season: 2026, wins: 90, losses: 72 },
  ];

  return result;
}

test("Lower winning percentage receives priority", u => {
  const before = competing(u);
  const result = select(before);

  assert.equal(result.status, "winner");
  assert.equal(result.winningTeamId, 121);
  assert.deepEqual(result.highestPriorityTeamIds, [121]);
  assert.equal(
    result.winningClaimId,
    before.releaseWaiverClaims![0].id
  );
});

test("Priority applies across leagues", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 95, losses: 67 },
    { teamId: 111, season: 2026, wins: 65, losses: 97 },
  ];

  const result = select(before);

  assert.equal(result.status, "winner");
  assert.equal(result.winningTeamId, 111);
});

test("Claim submission order does not affect priority", u => {
  const before = competing(u);
  const original = select(before);

  before.releaseWaiverClaims!.reverse();

  const reordered = select(before);

  assert.equal(
    reordered.winningTeamId,
    original.winningTeamId
  );

  assert.equal(
    reordered.winningClaimId,
    original.winningClaimId
  );
});

test("Winning percentage used instead of raw win totals", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 40, losses: 60 },
    { teamId: 111, season: 2026, wins: 35, losses: 15 },
  ];

  assert.equal(select(before).winningTeamId, 121);
});

test("Historical standings break equal-record ties", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
    { teamId: 121, season: 2025, wins: 90, losses: 72 },
    { teamId: 111, season: 2025, wins: 70, losses: 92 },
  ];

  const result = select(before);

  assert.equal(result.status, "winner");
  assert.equal(result.winningTeamId, 111);
});

test("Multiple historical seasons can resolve ties", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
    { teamId: 121, season: 2025, wins: 80, losses: 82 },
    { teamId: 111, season: 2025, wins: 80, losses: 82 },
    { teamId: 121, season: 2024, wins: 65, losses: 97 },
    { teamId: 111, season: 2024, wins: 95, losses: 67 },
  ];

  assert.equal(select(before).winningTeamId, 121);
});

test("Unresolved priority tie prevents automatic selection", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
  ];

  const result = select(before);

  assert.equal(result.status, "unresolved-tie");
  assert.equal(result.winningTeamId, null);
  assert.equal(result.winningClaimId, null);
  assert.deepEqual(
    result.highestPriorityTeamIds,
    [111, 121]
  );
});

test("Missing reference standings prevent selection", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 70, losses: 92 },
  ];

  assert.throws(
    () => select(before),
    /Missing reference season standings/
  );
});

test("Missing historical standings preserve unresolved tie", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
    { teamId: 121, season: 2025, wins: 70, losses: 92 },
  ];

  const result = select(before);

  assert.equal(result.status, "unresolved-tie");
  assert.equal(result.winningClaimId, null);
});

test("Duplicate standings rejected", u => {
  const before = competing(u);

  before.teamStandings!.push({
    ...before.teamStandings![0],
  });

  assert.throws(
    () => select(before),
    /Duplicate organization standings/
  );
});

test("Invalid standings rejected", u => {
  const before = competing(u);
  before.teamStandings![0].wins = -1;

  assert.throws(
    () => select(before),
    /Invalid standings win total/
  );
});

test("Competing claim selection preserves original universe", u => {
  const before = competing(u);
  const original = structuredClone(before);

  select(before);

  assert.deepEqual(before, original);
});

test("Unresolved tie preserves original universe", u => {
  const before = competing(u);

  before.teamStandings = [
    { teamId: 121, season: 2026, wins: 81, losses: 81 },
    { teamId: 111, season: 2026, wins: 81, losses: 81 },
  ];

  const original = structuredClone(before);

  select(before);

  assert.deepEqual(before, original);
});

console.log("\nRELEASE WAIVER PRIORITY TESTS: PASS");
