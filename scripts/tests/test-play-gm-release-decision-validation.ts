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

test("Acceptance decision structurally eligible", u => {
  assert.equal(decision(ready(u)).valid, true);
});

test("Rejection decision structurally eligible", u => {
  assert.equal(
    decision(ready(u), "rejected").valid,
    true
  );
});

test("Valid decision identifies player and selected claim", u => {
  const before = ready(u);
  const result = decision(before);

  assert.equal(result.reason, null);
  assert.equal(result.playerId, 1001);
  assert.equal(result.claimingTeamId, 121);
  assert.equal(
    result.winningClaimId,
    before.releaseWaiverClaims![0].id
  );
});

test("Single selected claim supports player decision", u => {
  const before = initialize(single(u));

  assert.equal(decision(before).valid, true);
});

test("Invalid decision value rejected", u => {
  invalid(
    ready(u),
    "pending" as ReleaseWaiverPlayerDecision
  );
});

test("Unknown release waiver record rejected", u => {
  const result = validateReleaseWaiverPlayerDecision(
    ready(u),
    "unknown",
    "accepted"
  );

  assert.equal(result.valid, false);
});

test("Duplicate release waiver record rejected", u => {
  const before = ready(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  invalid(before);
});

test("Decision before winning claim selection rejected", u => {
  invalid(single(u));
});

test("Previously accepted decision rejected", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].playerDecision = "accepted";

  invalid(before);
});

test("Previously rejected decision rejected", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].playerDecision = "rejected";

  invalid(before, "rejected");
});

test("Existing decision date rejected", u => {
  const before = ready(u);

  before.releaseWaiverRecords![0].playerDecisionDate =
    "2026-11-15";

  invalid(before);
});

test("Resolved release waiver record rejected", u => {
  const before = ready(u);

  before.releaseWaiverRecords![0].resolvedDate =
    "2026-11-15";

  invalid(before);
});

test("Missing selected organization rejected", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].claimingTeamId = null;

  invalid(before);
});

test("Originating organization cannot receive assignment", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].claimingTeamId = 147;

  invalid(before);
});

test("Unknown selected organization rejected", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].claimingTeamId = 999;

  invalid(before);
});

test("Missing linked DFA record rejected", u => {
  const before = ready(u);
  before.dfaRecords = [];

  invalid(before);
});

test("Duplicate linked DFA record rejected", u => {
  const before = ready(u);

  before.dfaRecords!.push({
    ...before.dfaRecords![0],
  });

  invalid(before);
});

test("Inconsistent DFA status rejected", u => {
  const before = ready(u);
  before.dfaRecords![0].status = "pending";

  invalid(before);
});

test("Incorrect player ownership rejected", u => {
  const before = ready(u);
  before.players[0].organizationId = 121;

  invalid(before);
});

test("Missing originating roster membership rejected", u => {
  const before = ready(u);
  before.teams[0].playerIds = [];

  invalid(before);
});

test("Duplicate receiving roster membership rejected", u => {
  const before = ready(u);
  before.teams[1].playerIds = [1001];

  invalid(before);
});

test("Invalid forty-man roster status rejected", u => {
  const before = ready(u);
  before.players[0].onFortyMan = true;

  invalid(before);
});

test("Invalid active roster status rejected", u => {
  const before = ready(u);
  before.players[0].onActiveRoster = true;

  invalid(before);
});

test("Decision before claim window closes rejected", u => {
  const before = ready(u);
  before.currentDate = "2026-11-14";

  invalid(before);
});

test("Invalid current date rejected", u => {
  const before = ready(u);
  before.currentDate = "2026-11-31";

  invalid(before);
});

test("Missing selected claim rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims =
    before.releaseWaiverClaims!.filter(
      c => c.status !== "selected"
    );

  invalid(before);
});

test("Multiple selected claims rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![1].status = "selected";
  before.releaseWaiverClaims![1].resolvedDate = null;

  invalid(before);
});

test("Selected claim organization mismatch rejected", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].claimingTeamId = 111;

  invalid(before);
});

test("Selected claim resolution date rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![0].resolvedDate =
    "2026-11-15";

  invalid(before);
});

test("Duplicate claim identifier rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![1].id =
    before.releaseWaiverClaims![0].id;

  invalid(before);
});

test("Inconsistent claim player rejected", u => {
  const before = ready(u);
  before.releaseWaiverClaims![0].playerId = 999;

  invalid(before);
});

test("Inconsistent originating organization rejected", u => {
  const before = ready(u);
  before.releaseWaiverClaims![0].originatingTeamId = 111;

  invalid(before);
});

test("Claim submitted before placement rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![0].claimDate =
    "2026-11-11";

  invalid(before);
});

test("Claim submitted after deadline rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![0].claimDate =
    "2026-11-15";

  invalid(before);
});

test("Unresolved competing claim rejected", u => {
  const before = ready(u);
  before.releaseWaiverClaims![1].status = "pending";
  before.releaseWaiverClaims![1].resolvedDate = null;

  invalid(before);
});

test("Missing competing claim resolution date rejected", u => {
  const before = ready(u);
  before.releaseWaiverClaims![1].resolvedDate = null;

  invalid(before);
});

test("Premature competing claim resolution rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![1].resolvedDate =
    "2026-11-14";

  invalid(before);
});

test("Future competing claim resolution rejected", u => {
  const before = ready(u);

  before.releaseWaiverClaims![1].resolvedDate =
    "2026-11-16";

  invalid(before);
});

test("Unknown salary does not invalidate structural decision", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  assert.equal(decision(ready(u)).valid, true);
});

test("Original universe preserved after acceptance validation", u => {
  const before = ready(u);
  const original = structuredClone(before);

  decision(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after rejection validation", u => {
  const before = ready(u);
  const original = structuredClone(before);

  decision(before, "rejected");

  assert.deepEqual(before, original);
});

test("Original universe preserved after invalid decision", u => {
  const before = ready(u);
  before.releaseWaiverRecords![0].claimingTeamId = null;

  const original = structuredClone(before);

  invalid(before);

  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER DECISION VALIDATION TESTS: PASS"
);
