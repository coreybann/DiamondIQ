import { signFreeAgent } from "../../src/lib/play-gm/signFreeAgent";
import { canSignFreeAgent } from "../../src/lib/play-gm/canSignFreeAgent";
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


import { buildUnclaimedReleaseRetainedSalary } from "../../src/lib/play-gm/buildUnclaimedReleaseRetainedSalary";

function buildRetained(
  u: GMUniverse,
  remaining: number | null = null
) {
  return buildUnclaimedReleaseRetainedSalary(
    u,
    recordId(u),
    remaining
  );
}


import { executeUnclaimedRelease } from "../../src/lib/play-gm/executeUnclaimedRelease";

function releaseUniverse(u: GMUniverse): GMUniverse {
  const result = clearedUnclaimed(u);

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

function releasePlayer(
  u: GMUniverse,
  remaining: number | null = null
): GMUniverse {
  return executeUnclaimedRelease(
    u,
    recordId(u),
    remaining
  );
}


import {
  executeRejectedReleaseWaiverClaim
} from "../../src/lib/play-gm/executeRejectedReleaseWaiverClaim";

function rejectedUniverse(u: GMUniverse): GMUniverse {
  const result = record(ready(u), "rejected");

  const ids = [
    108,109,110,111,112,113,114,115,116,117,
    118,119,120,121,133,134,135,136,137,138,
    139,140,141,142,143,144,145,146,147,158
  ];

  for (const id of ids) {
    if (result.teams.some(team => team.id === id)) continue;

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

function rejectClaim(
  u: GMUniverse,
  remaining: number | null = null
): GMUniverse {
  return executeRejectedReleaseWaiverClaim(
    u,
    recordId(u),
    remaining
  );
}


import {
  runDailyReleaseWaiverResolution
} from "../../src/lib/play-gm/runDailyReleaseWaiverResolution";

function dailyRelease(u: GMUniverse) {
  return runDailyReleaseWaiverResolution(
    u,
    "2026-03-26"
  );
}

test("Open release waivers remain pending", u => {
  const before = releaseUniverse(u);

  before.releaseWaiverRecords![0].status =
    "on-release-waivers";

  before.currentDate = "2026-11-13";

  const result = dailyRelease(before);

  assert.equal(result.summary.awaitingDeadline, 1);
  assert.equal(result.summary.executionErrors, 0);
  assert.equal(result.universe, before);
});

test("Expired unclaimed waivers automatically release player", u => {
  const before = releaseUniverse(u);

  before.releaseWaiverRecords![0].status =
    "on-release-waivers";

  const result = dailyRelease(before);

  assert.equal(result.summary.releasedUnclaimed, 1);
  assert.equal(result.summary.executionErrors, 0);
  assert.equal(result.universe.players[0].organizationId, null);
  assert.equal(canSignFreeAgent(result.universe, 1001).eligible, true);
});

test("Cleared release automatically completes", u => {
  const result = dailyRelease(releaseUniverse(u));

  assert.equal(result.summary.releasedUnclaimed, 1);
  assert.equal(result.universe.dfaRecords![0].status, "released");
});

test("Rejected claim automatically completes", u => {
  const result = dailyRelease(rejectedUniverse(u));

  assert.equal(result.summary.releasedRejected, 1);
  assert.equal(result.summary.executionErrors, 0);
  assert.equal(result.universe.players[0].organizationId, null);
});

test("Expired competing claims initialize player decision", u => {
  const before = rejectedUniverse(u);

  const release = before.releaseWaiverRecords![0];

  release.status = "on-release-waivers";
  release.claimingTeamId = null;
  release.playerDecision = null;
  release.playerDecisionDate = null;

  for (const claim of before.releaseWaiverClaims!) {
    claim.status = "pending";
    claim.resolvedDate = null;
  }

  const result = dailyRelease(before);

  assert.equal(result.summary.awaitingPlayerDecision, 1);
  assert.equal(result.summary.executionErrors, 0);

  assert.equal(
    result.universe.releaseWaiverRecords![0].claimingTeamId,
    121
  );
});

test("Pending player decision is preserved", u => {
  const before = rejectedUniverse(u);

  before.releaseWaiverRecords![0].playerDecision = "pending";
  before.releaseWaiverRecords![0].playerDecisionDate = null;

  const result = dailyRelease(before);

  assert.equal(result.summary.awaitingPlayerDecision, 1);
  assert.equal(result.universe.players[0].organizationId, 147);
});

test("Accepted claim completes with pending financial reconciliation", u => {
  const before = fullUniverse(u);
  const snapshot = structuredClone(before);

  const result = dailyRelease(before);
  const after = result.universe;

  assert.equal(result.summary.acquired, 1);
  assert.equal(result.summary.acquisitionsPendingFinancials, 1);
  assert.equal(result.summary.financialReviews, 0);
  assert.equal(result.requiresReview, false);

  const player = after.players.find(p => p.id === 1001)!;
  const origin = after.teams.find(t => t.id === 147)!;
  const acquiring = after.teams.find(t => t.id === 121)!;

  assert.equal(player.organizationId, 121);
  assert.equal(player.onFortyMan, true);
  assert.equal(player.onActiveRoster, false);
  assert.equal(player.salaryMillions, before.players[0].salaryMillions);
  assert.equal(player.salaryType, before.players[0].salaryType);
  assert.equal(player.contractStatus, before.players[0].contractStatus);

  assert.equal(origin.playerIds.includes(1001), false);
  assert.equal(acquiring.playerIds.includes(1001), true);

  assert.equal(origin.payrollMillions, 10);
  assert.equal(acquiring.payrollMillions, 100);
  assert.equal(origin.payrollKnown, false);
  assert.equal(acquiring.payrollKnown, false);

  assert.equal(after.releaseWaiverRecords![0].status, "claimed");
  assert.equal(
    after.releaseWaiverRecords![0].financialReconciliationPending,
    true
  );

  assert.equal(after.dfaRecords![0].status, "claimed");
  assert.equal(after.dfaRecords![0].acquiringTeamId, 121);

  assert.equal(
    after.releaseWaiverClaims!.filter(c => c.status === "accepted").length,
    1
  );

  validateUniverseRosters(after.teams, after.players);

  assert.deepEqual(before, snapshot);

  const repeated = dailyRelease(after);

  assert.equal(repeated.summary.evaluated, 0);
  assert.deepEqual(repeated.universe, after);
});

test("Pending financial acquisition cannot exceed 40-man capacity", u => {
  const before = fillRoster(fullUniverse(u), 40);
  const snapshot = structuredClone(before);

  const result = dailyRelease(before);

  assert.equal(result.summary.acquired, 0);
  assert.equal(result.summary.executionErrors, 1);
  assert.equal(result.requiresReview, true);
  assert.deepEqual(result.universe, snapshot);
  assert.deepEqual(before, snapshot);
});

test("Verified daily acquisition preserves exact payroll accounting", u => {
  const before = fullUniverse(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  const result = runDailyReleaseWaiverResolution(
    before,
    "2026-03-26",
    new Map([
      [recordId(before), { verification, authorization }]
    ])
  );

  assert.equal(result.summary.acquired, 1);
  assert.equal(result.summary.acquisitionsPendingFinancials, 0);
  assert.equal(result.requiresReview, false);

  assert.equal(
    result.universe.teams.find(t => t.id === 147)!.payrollMillions,
    5
  );

  assert.equal(
    result.universe.teams.find(t => t.id === 121)!.payrollMillions,
    105
  );

  assert.equal(
    result.universe.releaseWaiverAcquisitionAccounting!.length,
    1
  );
});

test("Completed release is not processed twice", u => {
  const first = dailyRelease(releaseUniverse(u));
  const second = dailyRelease(first.universe);

  assert.equal(second.summary.evaluated, 0);
  assert.deepEqual(second.universe, first.universe);
});

test("Failed processing does not partially mutate universe", u => {
  const before = releaseUniverse(u);

  before.teams.pop();

  const snapshot = JSON.stringify(before);
  const result = dailyRelease(before);

  assert.equal(result.summary.executionErrors, 1);
  assert.equal(result.requiresReview, true);
  assert.equal(JSON.stringify(result.universe), snapshot);
  assert.equal(JSON.stringify(before), snapshot);
});

test("Legacy universe without release records supported", u => {
  delete u.releaseWaiverRecords;

  const result = dailyRelease(u);

  assert.equal(result.summary.evaluated, 0);
  assert.equal(result.requiresReview, false);
});

console.log("\nDAILY RELEASE WAIVER RESOLUTION TESTS: PASS");


test("Pending outright claim reserves final release waiver roster spot", u => {
  const before = fillRoster(placed(u), 39);

  before.waiverClaims = [{
    id: "reserved-outright-claim",
    dfaRecordId: "other-dfa",
    playerId: 99999,
    originatingTeamId: 111,
    claimingTeamId: 121,
    submittedDate: before.currentDate,
    status: "pending",
    resolvedDate: null,
    resolutionReason: null,
  }];

  const result = validateReleaseWaiverClaim(
    before,
    recordId(before),
    121
  );

  assert.equal(result.valid, false);
});

test("Available final roster spot permits release waiver claim", u => {
  const before = fillRoster(placed(u), 39);

  const result = validateReleaseWaiverClaim(
    before,
    recordId(before),
    121
  );

  assert.equal(result.valid, true);
});

test("Unsuccessful release claim no longer reserves roster space", u => {
  const before = fillRoster(placed(u), 39);

  before.releaseWaiverClaims = [{
    id: "previous-release-claim",
    releaseWaiverRecordId: "previous-release-record",
    playerId: 99999,
    originatingTeamId: 111,
    claimingTeamId: 121,
    claimDate: before.currentDate,
    status: "unsuccessful",
    resolvedDate: before.currentDate,
  }];

  const result = validateReleaseWaiverClaim(
    before,
    recordId(before),
    121
  );

  assert.equal(result.valid, true);
});

console.log("\\nSHARED WAIVER CAPACITY TESTS: PASS");
