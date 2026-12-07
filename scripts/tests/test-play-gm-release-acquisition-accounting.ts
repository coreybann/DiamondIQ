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

test("Completed acquisition creates accounting record", u => {
  const result = validatedAcquisition(fullUniverse(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting!.length,
    1
  );
});

test("Accounting identifier generated", u => {
  assert.ok(accountingEntry(fullUniverse(u)).id);
});

test("Release waiver record correctly linked", u => {
  const before = fullUniverse(u);

  assert.equal(
    accountingEntry(before).releaseRecordId,
    recordId(before)
  );
});

test("Original DFA record correctly linked", u => {
  const before = fullUniverse(u);

  assert.equal(
    accountingEntry(before).dfaRecordId,
    before.dfaRecords![0].id
  );
});

test("Winning claim correctly linked", u => {
  const before = fullUniverse(u);

  assert.equal(
    accountingEntry(before).winningClaimId,
    verificationFixture(before).winningClaimId
  );
});

test("Player identifier correctly recorded", u => {
  assert.equal(accountingEntry(fullUniverse(u)).playerId, 1001);
});

test("Originating organization correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u)).originatingTeamId,
    147
  );
});

test("Acquiring organization correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u)).acquiringTeamId,
    121
  );
});

test("Acquisition season correctly recorded", u => {
  const before = fullUniverse(u);

  assert.equal(accountingEntry(before).season, before.season);
});

test("Acquisition date correctly recorded", u => {
  const before = fullUniverse(u);

  assert.equal(
    accountingEntry(before).acquisitionDate,
    before.currentDate
  );
});

test("Annual player salary correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u)).annualSalaryMillions,
    10
  );
});

test("Remaining contractual obligation correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .remainingContractSalaryMillions,
    25
  );
});

test("Current-season salary transfer correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .currentSeasonSalaryTransferMillions,
    5
  );
});

test("Original originating payroll correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .originatingPayrollBeforeMillions,
    10
  );
});

test("Updated originating payroll correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .originatingPayrollAfterMillions,
    5
  );
});

test("Original acquiring payroll correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .acquiringPayrollBeforeMillions,
    100
  );
});

test("Updated acquiring payroll correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u))
      .acquiringPayrollAfterMillions,
    105
  );
});

test("Accounting payroll matches updated organization payroll", u => {
  const result = validatedAcquisition(fullUniverse(u));
  const entry = result.releaseWaiverAcquisitionAccounting![0];

  assert.equal(
    entry.originatingPayrollAfterMillions,
    result.teams.find(t => t.id === 147)!.payrollMillions
  );

  assert.equal(
    entry.acquiringPayrollAfterMillions,
    result.teams.find(t => t.id === 121)!.payrollMillions
  );
});

test("Recorded payroll transfer remains balanced", u => {
  const entry = accountingEntry(fullUniverse(u));

  assert.equal(
    entry.originatingPayrollBeforeMillions -
      entry.originatingPayrollAfterMillions,
    entry.acquiringPayrollAfterMillions -
      entry.acquiringPayrollBeforeMillions
  );
});

test("Waiver fee correctly recorded", u => {
  assert.equal(
    accountingEntry(fullUniverse(u)).waiverFeeMillions,
    0.000001
  );
});

test("Waiver fee initially remains unsettled", u => {
  assert.equal(
    accountingEntry(fullUniverse(u)).waiverFeeSettlementStatus,
    "pending"
  );
});

test("Complete financial authorization preserved", u => {
  const before = fullUniverse(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  const result = executeValidatedReleaseWaiverAcquisition(
    before,
    recordId(before),
    verification,
    authorization
  );

  assert.deepEqual(
    result.releaseWaiverAcquisitionAccounting![0].authorization,
    authorization
  );
});

test("Accounting authorization snapshot independently stored", u => {
  const before = fullUniverse(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  const result = executeValidatedReleaseWaiverAcquisition(
    before,
    recordId(before),
    verification,
    authorization
  );

  authorization.verification.allocation
    .remainingContractSalaryMillions = 999;

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .authorization.verification.allocation
      .remainingContractSalaryMillions,
    25
  );
});

test("Existing saves without accounting field remain supported", u => {
  const before = fullUniverse(u);

  delete before.releaseWaiverAcquisitionAccounting;

  const result = validatedAcquisition(before);

  assert.equal(
    result.releaseWaiverAcquisitionAccounting!.length,
    1
  );
});

test("Existing empty accounting history supported", u => {
  const before = fullUniverse(u);

  before.releaseWaiverAcquisitionAccounting = [];

  const result = validatedAcquisition(before);

  assert.equal(
    result.releaseWaiverAcquisitionAccounting!.length,
    1
  );
});

test("Existing unrelated accounting history preserved", u => {
  const before = fullUniverse(u);

  const previous = {
    ...accountingEntry(before),
    id: "historical-accounting",
    releaseRecordId: "historical-release",
    dfaRecordId: "historical-dfa",
    winningClaimId: "historical-claim",
    authorization: {
      ...accountingEntry(before).authorization,
      id: "historical-authorization",
      releaseRecordId: "historical-release",
    },
  };

  before.releaseWaiverAcquisitionAccounting = [previous];

  const result = validatedAcquisition(before);

  assert.equal(
    result.releaseWaiverAcquisitionAccounting!.length,
    2
  );

  assert.deepEqual(
    result.releaseWaiverAcquisitionAccounting![0],
    previous
  );
});

test("Duplicate release accounting rejected", u => {
  const before = fullUniverse(u);

  before.releaseWaiverAcquisitionAccounting = [
    accountingEntry(before),
  ];

  assert.throws(
    () => validatedAcquisition(before),
    /accounting already exists/
  );
});

test("Duplicate authorization accounting rejected", u => {
  const before = fullUniverse(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  before.releaseWaiverAcquisitionAccounting = [{
    ...accountingEntry(before),
    releaseRecordId: "different-release-record",
    authorization,
  }];

  assert.throws(
    () => executeValidatedReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    ),
    /accounting already exists/
  );
});

test("Accounting survives structured cloning", u => {
  const result = validatedAcquisition(fullUniverse(u));
  const cloned = structuredClone(result);

  assert.deepEqual(
    cloned.releaseWaiverAcquisitionAccounting,
    result.releaseWaiverAcquisitionAccounting
  );
});

test("Accounting survives JSON serialization", u => {
  const result = validatedAcquisition(fullUniverse(u));

  const restored = JSON.parse(
    JSON.stringify(result)
  ) as GMUniverse;

  assert.deepEqual(
    restored.releaseWaiverAcquisitionAccounting,
    result.releaseWaiverAcquisitionAccounting
  );
});

test("Accounting creation preserves original universe", u => {
  const before = fullUniverse(u);
  const original = structuredClone(before);

  validatedAcquisition(before);

  assert.deepEqual(before, original);
});

test("Rejected duplicate accounting preserves original universe", u => {
  const before = fullUniverse(u);

  before.releaseWaiverAcquisitionAccounting = [
    accountingEntry(before),
  ];

  const original = structuredClone(before);

  assert.throws(() => validatedAcquisition(before));
  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION ACCOUNTING TESTS: PASS"
);
