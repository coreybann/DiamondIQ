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

import { evaluateReleaseWaiverAcquisitionEligibility } from "../../src/lib/play-gm/evaluateReleaseWaiverAcquisitionEligibility";

import { evaluateReleaseWaiverAcquisitionFinancials } from "../../src/lib/play-gm/evaluateReleaseWaiverAcquisitionFinancials";

import {
  evaluateReleaseWaiverPayrollReconciliation,
  type ReleaseWaiverPayrollAllocation,
} from "../../src/lib/play-gm/evaluateReleaseWaiverPayrollReconciliation";

import {
  validateReleaseWaiverFinancialVerification,
  type ReleaseWaiverFinancialVerification,
} from "../../src/lib/play-gm/validateReleaseWaiverFinancialVerification";

import { evaluateReleaseWaiverAcquisitionReadiness } from "../../src/lib/play-gm/evaluateReleaseWaiverAcquisitionReadiness";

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


function accepted(u: GMUniverse): GMUniverse {
  return record(ready(u));
}

function evaluate(u: GMUniverse) {
  return evaluateReleaseWaiverAcquisitionEligibility(
    u,
    recordId(u)
  );
}

function ineligible(u: GMUniverse) {
  const result = evaluate(u);

  assert.equal(result.eligible, false);
  assert.ok(result.reason);
}

function fillRoster(
  u: GMUniverse,
  count: number,
  onFortyMan = true
): GMUniverse {
  const team = u.teams.find(t => t.id === 121)!;

  for (let i = 0; i < count; i++) {
    const id = 2000 + i;

    u.players.push({
      ...u.players[0],
      id,
      name: `Receiving Player ${i + 1}`,
      organizationId: 121,
      rosterStatus: onFortyMan
        ? "40-man"
        : "minor-league",
      onFortyMan,
      onActiveRoster: false,
    });

    team.playerIds.push(id);
  }

  return u;
}


function financials(u: GMUniverse) {
  return evaluateReleaseWaiverAcquisitionFinancials(
    u,
    recordId(u)
  );
}


function integrated(
  u: GMUniverse,
  remainingSalary: number | null = null
) {
  return evaluateReleaseWaiverAcquisitionFinancials(
    u,
    recordId(u),
    remainingSalary
  );
}


function reconcile(
  u: GMUniverse,
  overrides: Partial<ReleaseWaiverPayrollAllocation> = {}
) {
  return evaluateReleaseWaiverPayrollReconciliation(
    u,
    recordId(u),
    {
      season: 2026,
      remainingContractSalaryMillions: 25,
      currentSeasonSalaryTransferMillions: 5,
      originatingPayrollReductionMillions: 5,
      acquiringPayrollIncreaseMillions: 5,
      ...overrides,
    }
  );
}

function invalidPayrollAllocation(
  u: GMUniverse,
  overrides: Partial<ReleaseWaiverPayrollAllocation>
) {
  const result = reconcile(u, overrides);

  assert.equal(result.valid, false);
  assert.equal(result.status, "invalid-payroll-allocation");
  assert.ok(result.reason);
  assert.equal(result.canExecuteAcquisition, false);
  assert.equal(result.projectedOriginatingPayrollMillions, null);
  assert.equal(result.projectedAcquiringPayrollMillions, null);
}


function verificationFixture(
  u: GMUniverse
): ReleaseWaiverFinancialVerification {
  const winningClaim = u.releaseWaiverClaims!.find(
    entry => entry.status === "selected"
  )!;

  return {
    releaseRecordId: recordId(u),
    winningClaimId: winningClaim.id,
    playerId: 1001,
    originatingTeamId: 147,
    acquiringTeamId: 121,
    season: 2026,
    verifiedDate: u.currentDate,
    allocation: {
      season: 2026,
      remainingContractSalaryMillions: 25,
      currentSeasonSalaryTransferMillions: 5,
      originatingPayrollReductionMillions: 5,
      acquiringPayrollIncreaseMillions: 5,
    },
    verifiedPlayerSalaryMillions: 10,
    verifiedOriginatingPayrollMillions: 10,
    verifiedAcquiringPayrollMillions: 100,
    source: "confirmed-contract",
    evidenceReference: "test-contract-1001",
  };
}

function verifyFinancials(
  u: GMUniverse,
  overrides: Partial<ReleaseWaiverFinancialVerification> = {}
) {
  return validateReleaseWaiverFinancialVerification(
    u,
    recordId(u),
    {
      ...verificationFixture(u),
      ...overrides,
    }
  );
}

function rejectVerification(
  u: GMUniverse,
  overrides: Partial<ReleaseWaiverFinancialVerification> = {}
) {
  const result = verifyFinancials(u, overrides);

  assert.equal(result.valid, false);
  assert.ok(result.reason);
  assert.equal(result.requiresFinancialReview, true);
}


function acquisitionReadiness(
  u: GMUniverse,
  overrides: Partial<ReleaseWaiverFinancialVerification> = {}
) {
  return evaluateReleaseWaiverAcquisitionReadiness(
    u,
    recordId(u),
    {
      ...verificationFixture(u),
      ...overrides,
    }
  );
}


import {
  authorizeReleaseWaiverAcquisition,
  validateReleaseWaiverAcquisitionAuthorization,
  type ReleaseWaiverAcquisitionAuthorization,
} from "../../src/lib/play-gm/authorizeReleaseWaiverAcquisition";

function createAuthorization(
  u: GMUniverse,
  verification = verificationFixture(u),
  reference = "test-financial-review"
) {
  return authorizeReleaseWaiverAcquisition(
    u,
    recordId(u),
    verification,
    reference
  );
}

function checkAuthorization(
  u: GMUniverse,
  authorization: ReleaseWaiverAcquisitionAuthorization,
  verification = verificationFixture(u)
) {
  return validateReleaseWaiverAcquisitionAuthorization(
    u,
    recordId(u),
    authorization,
    verification
  );
}


import { executeReleaseWaiverAcquisition } from "../../src/lib/play-gm/executeReleaseWaiverAcquisition";

function executeAcquisition(u: GMUniverse): GMUniverse {
  const verification = verificationFixture(u);
  const authorization = createAuthorization(u, verification);

  return executeReleaseWaiverAcquisition(
    u,
    recordId(u),
    verification,
    authorization
  );
}


import { executeValidatedReleaseWaiverAcquisition } from "../../src/lib/play-gm/executeValidatedReleaseWaiverAcquisition";
import { validateUniverseRosters } from "../../src/lib/play-gm/validateUniverseRosters";

function fullUniverse(u: GMUniverse): GMUniverse {
  const result = accepted(u);

  const mlbTeamIds = [
    108, 109, 110, 111, 112, 113,
    114, 115, 116, 117, 118, 119,
    120, 121, 133, 134, 135, 136,
    137, 138, 139, 140, 141, 142,
    143, 144, 145, 146, 147, 158,
  ];

  for (const id of mlbTeamIds) {
    if (result.teams.some(team => team.id === id)) {
      continue;
    }

    result.teams.push({
      id,
      name: `Test Organization ${id}`,
      abbreviation: `T${id}`,
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    });
  }

  return result;
}

function validatedAcquisition(u: GMUniverse): GMUniverse {
  const verification = verificationFixture(u);
  const authorization = createAuthorization(u, verification);

  return executeValidatedReleaseWaiverAcquisition(
    u,
    recordId(u),
    verification,
    authorization
  );
}


function accountingEntry(u: GMUniverse) {
  return validatedAcquisition(u)
    .releaseWaiverAcquisitionAccounting![0];
}


import { clearReleaseWaivers as clearUnclaimedWaivers } from "../../src/lib/play-gm/clearReleaseWaivers";
import { evaluateUnclaimedReleaseEligibility } from "../../src/lib/play-gm/evaluateUnclaimedReleaseEligibility";

function clearedUnclaimed(u: GMUniverse): GMUniverse {
  const before = closed(placed(u));

  return clearUnclaimedWaivers(
    before,
    recordId(before)
  );
}

function unclaimedEligibility(u: GMUniverse) {
  return evaluateUnclaimedReleaseEligibility(
    u,
    recordId(u)
  );
}

function rejectUnclaimed(u: GMUniverse) {
  const result = unclaimedEligibility(u);

  assert.equal(result.eligible, false);
  assert.ok(result.reason);
  assert.equal(result.requiresFinancialReview, true);
}

test("Unclaimed cleared player eligible for release", u => {
  const result = unclaimedEligibility(clearedUnclaimed(u));

  assert.equal(result.eligible, true);
  assert.equal(result.reason, null);
});

test("Eligible release identifies correct player", u => {
  assert.equal(
    unclaimedEligibility(clearedUnclaimed(u)).playerId,
    1001
  );
});

test("Eligible release identifies originating organization", u => {
  assert.equal(
    unclaimedEligibility(clearedUnclaimed(u)).originatingTeamId,
    147
  );
});

test("Eligible release identifies original DFA record", u => {
  const before = clearedUnclaimed(u);

  assert.equal(
    unclaimedEligibility(before).dfaRecordId,
    before.dfaRecords![0].id
  );
});

test("Eligible release identifies release waiver record", u => {
  const before = clearedUnclaimed(u);

  assert.equal(
    unclaimedEligibility(before).releaseRecordId,
    recordId(before)
  );
});

test("Eligible release still requires financial review", u => {
  assert.equal(
    unclaimedEligibility(clearedUnclaimed(u))
      .requiresFinancialReview,
    true
  );
});

test("Unknown release record rejected", u => {
  const result = evaluateUnclaimedReleaseEligibility(
    clearedUnclaimed(u),
    "unknown-release"
  );

  assert.equal(result.eligible, false);
});

test("Duplicate release records rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  rejectUnclaimed(before);
});

test("Active release waivers prevent finalization", u => {
  rejectUnclaimed(placed(u));
});

test("Pending player decision prevents unclaimed release", u => {
  rejectUnclaimed(ready(u));
});

test("Accepted player decision prevents unclaimed release", u => {
  rejectUnclaimed(accepted(u));
});

test("Rejected player decision requires separate resolution", u => {
  rejectUnclaimed(record(ready(u), "rejected"));
});

test("Completed acquisition prevents unclaimed release", u => {
  rejectUnclaimed(executeAcquisition(accepted(u)));
});

test("Already released player rejected", u => {
  const before = clearedUnclaimed(u);
  before.releaseWaiverRecords![0].status = "released";

  rejectUnclaimed(before);
});

test("Conflicting claiming organization rejected", u => {
  const before = clearedUnclaimed(u);
  before.releaseWaiverRecords![0].claimingTeamId = 121;

  rejectUnclaimed(before);
});

test("Conflicting player decision rejected", u => {
  const before = clearedUnclaimed(u);
  before.releaseWaiverRecords![0].playerDecision = "accepted";

  rejectUnclaimed(before);
});

test("Conflicting player decision date rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords![0].playerDecisionDate =
    before.currentDate;

  rejectUnclaimed(before);
});

test("Existing resolution date rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords![0].resolvedDate =
    before.currentDate;

  rejectUnclaimed(before);
});

test("Existing waiver claim prevents unclaimed release", u => {
  const before = clearedUnclaimed(u);
  const release = before.releaseWaiverRecords![0];

  before.releaseWaiverClaims = [{
    id: "conflicting-claim",
    releaseWaiverRecordId: release.id,
    playerId: release.playerId,
    originatingTeamId: release.originatingTeamId,
    claimingTeamId: 121,
    claimDate: release.waiverStartDate,
    status: "pending",
    resolvedDate: null,
  }];

  rejectUnclaimed(before);
});

test("Missing linked DFA record rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords = [];

  rejectUnclaimed(before);
});

test("Duplicate linked DFA record rejected", u => {
  const before = clearedUnclaimed(u);

  before.dfaRecords!.push({
    ...before.dfaRecords![0],
  });

  rejectUnclaimed(before);
});

test("Incorrect DFA status rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords![0].status = "pending";

  rejectUnclaimed(before);
});

test("Incorrect DFA player rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords![0].playerId = 9999;

  rejectUnclaimed(before);
});

test("Incorrect DFA organization rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords![0].teamId = 111;

  rejectUnclaimed(before);
});

test("Resolved DFA record rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords![0].resolvedDate = before.currentDate;

  rejectUnclaimed(before);
});

test("DFA acquiring organization conflict rejected", u => {
  const before = clearedUnclaimed(u);
  before.dfaRecords![0].acquiringTeamId = 121;

  rejectUnclaimed(before);
});

test("Missing player rejected", u => {
  const before = clearedUnclaimed(u);
  before.players = [];

  rejectUnclaimed(before);
});

test("Duplicate player rejected", u => {
  const before = clearedUnclaimed(u);

  before.players.push({
    ...before.players[0],
  });

  rejectUnclaimed(before);
});

test("Incorrect player ownership rejected", u => {
  const before = clearedUnclaimed(u);
  before.players[0].organizationId = 121;

  rejectUnclaimed(before);
});

test("Incorrect player roster status rejected", u => {
  const before = clearedUnclaimed(u);
  before.players[0].rosterStatus = "minor-league";

  rejectUnclaimed(before);
});

test("Forty-man roster conflict rejected", u => {
  const before = clearedUnclaimed(u);
  before.players[0].onFortyMan = true;

  rejectUnclaimed(before);
});

test("Active roster conflict rejected", u => {
  const before = clearedUnclaimed(u);
  before.players[0].onActiveRoster = true;

  rejectUnclaimed(before);
});

test("Missing organization membership rejected", u => {
  const before = clearedUnclaimed(u);
  before.teams[0].playerIds = [];

  rejectUnclaimed(before);
});

test("Duplicate organization membership rejected", u => {
  const before = clearedUnclaimed(u);
  before.teams[0].playerIds.push(1001);

  rejectUnclaimed(before);
});

test("Membership in another organization rejected", u => {
  const before = clearedUnclaimed(u);
  before.teams[1].playerIds.push(1001);

  rejectUnclaimed(before);
});

test("Competing unresolved release record rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
    id: "competing-release",
  });

  rejectUnclaimed(before);
});

test("Malformed franchise date rejected", u => {
  const before = clearedUnclaimed(u);
  before.currentDate = "invalid-date";

  rejectUnclaimed(before);
});

test("Impossible franchise date rejected", u => {
  const before = clearedUnclaimed(u);
  before.currentDate = "2026-11-31";

  rejectUnclaimed(before);
});

test("Release on waiver deadline rejected", u => {
  const before = clearedUnclaimed(u);

  before.currentDate =
    before.releaseWaiverRecords![0].waiverDeadline;

  rejectUnclaimed(before);
});

test("Release before waiver deadline rejected", u => {
  const before = clearedUnclaimed(u);
  before.currentDate = "2026-11-13";

  rejectUnclaimed(before);
});

test("Waiver placement before designation rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords![0].waiverStartDate =
    "2026-11-09";

  rejectUnclaimed(before);
});

test("Waiver deadline exceeding DFA deadline rejected", u => {
  const before = clearedUnclaimed(u);

  before.releaseWaiverRecords![0].waiverDeadline =
    "2026-11-18";

  before.currentDate = "2026-11-19";

  rejectUnclaimed(before);
});

test("Unknown salary does not prevent structural eligibility", u => {
  const before = clearedUnclaimed(u);

  before.players[0].salaryMillions = null;
  before.players[0].salaryType = "unknown";

  const result = unclaimedEligibility(before);

  assert.equal(result.eligible, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Unknown payroll requires financial review", u => {
  const before = clearedUnclaimed(u);
  before.teams[0].payrollKnown = false;

  const result = unclaimedEligibility(before);

  assert.equal(result.eligible, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Successful eligibility evaluation preserves universe", u => {
  const before = clearedUnclaimed(u);
  const original = structuredClone(before);

  unclaimedEligibility(before);

  assert.deepEqual(before, original);
});

test("Failed eligibility evaluation preserves universe", u => {
  const before = clearedUnclaimed(u);
  before.players[0].organizationId = 121;

  const original = structuredClone(before);

  rejectUnclaimed(before);

  assert.deepEqual(before, original);
});

console.log(
  "\nUNCLAIMED RELEASE ELIGIBILITY TESTS: PASS"
);
