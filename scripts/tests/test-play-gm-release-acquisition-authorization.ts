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

test("Valid financial authorization created", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  assert.ok(authorization.id);
  assert.equal(authorization.releaseRecordId, recordId(before));
});

test("Authorization date and season correctly recorded", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  assert.equal(authorization.authorizedDate, before.currentDate);
  assert.equal(authorization.authorizedSeason, before.season);
});

test("Financial review reference preserved", u => {
  const authorization = createAuthorization(accepted(u));

  assert.equal(
    authorization.reviewReference,
    "test-financial-review"
  );
});

test("Financial review reference trimmed", u => {
  const before = accepted(u);

  const authorization = createAuthorization(
    before,
    verificationFixture(before),
    "  reviewed-contract  "
  );

  assert.equal(
    authorization.reviewReference,
    "reviewed-contract"
  );
});

test("Empty financial review reference rejected", u => {
  const before = accepted(u);

  assert.throws(() =>
    createAuthorization(before, verificationFixture(before), "")
  );
});

test("Whitespace financial review reference rejected", u => {
  const before = accepted(u);

  assert.throws(() =>
    createAuthorization(before, verificationFixture(before), "   ")
  );
});

test("Valid authorization successfully validated", u => {
  const before = accepted(u);
  const result = checkAuthorization(
    before,
    createAuthorization(before)
  );

  assert.equal(result.valid, true);
  assert.equal(result.reason, null);
});

test("Authorization identifiers remain unique", u => {
  const before = accepted(u);

  assert.notEqual(
    createAuthorization(before).id,
    createAuthorization(before).id
  );
});

test("Approved financial snapshot independently preserved", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  assert.deepEqual(authorization.verification, verification);
  assert.notEqual(authorization.verification, verification);
  assert.notEqual(
    authorization.verification.allocation,
    verification.allocation
  );
});

test("Changed input cannot modify approved snapshot", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  verification.allocation.remainingContractSalaryMillions = 50;

  assert.equal(
    authorization.verification.allocation.remainingContractSalaryMillions,
    25
  );
});

test("Missing authorization identifier rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.id = "";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Incorrect release record authorization rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.releaseRecordId = "incorrect-record";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Outdated authorization rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.authorizedDate = "2026-11-14";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Future authorization rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.authorizedDate = "2026-11-16";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Incorrect authorization season rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.authorizedSeason = 2027;

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Missing authorization review reference rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  authorization.reviewReference = "";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Changed verification identity rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  for (const changes of [
    { playerId: 9999 },
    { winningClaimId: "incorrect-claim" },
    { originatingTeamId: 111 },
    { acquiringTeamId: 111 },
    { releaseRecordId: "incorrect-record" },
    { season: 2027 },
    { verifiedDate: "2026-11-14" },
    { evidenceReference: "different-contract" },
    { source: "simulated-contract" as const },
  ]) {
    assert.equal(
      checkAuthorization(before, authorization, {
        ...verificationFixture(before),
        ...changes,
      }).valid,
      false
    );
  }
});

test("Changed verified financial amounts rejected", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  for (const changes of [
    { verifiedPlayerSalaryMillions: 12 },
    { verifiedOriginatingPayrollMillions: 15 },
    { verifiedAcquiringPayrollMillions: 110 },
  ]) {
    assert.equal(
      checkAuthorization(before, authorization, {
        ...verificationFixture(before),
        ...changes,
      }).valid,
      false
    );
  }
});

test("Changed remaining contractual obligation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  verification.allocation.remainingContractSalaryMillions = 50;

  assert.equal(
    checkAuthorization(before, authorization, verification).valid,
    false
  );
});

test("Changed balanced payroll allocation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  verification.allocation.currentSeasonSalaryTransferMillions = 3;
  verification.allocation.originatingPayrollReductionMillions = 3;
  verification.allocation.acquiringPayrollIncreaseMillions = 3;

  assert.equal(
    checkAuthorization(before, authorization, verification).valid,
    false
  );
});

test("Changed allocation season rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  verification.allocation.season = 2027;

  assert.equal(
    checkAuthorization(before, authorization, verification).valid,
    false
  );
});

test("Changed player salary invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  before.players[0].salaryMillions = 12;

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Changed originating payroll invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  before.teams[0].payrollMillions = 15;

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Changed acquiring payroll invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  before.teams[1].payrollMillions = 110;

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Changed franchise date invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  before.currentDate = "2026-11-16";

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Receiving roster becoming full invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  fillRoster(before, 40);

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Changed player ownership invalidates authorization", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);

  before.players[0].organizationId = 111;

  assert.equal(
    checkAuthorization(before, authorization).valid,
    false
  );
});

test("Pending player decision prevents authorization", u => {
  assert.throws(() => createAuthorization(ready(u)));
});

test("Rejected player decision prevents authorization", u => {
  assert.throws(() =>
    createAuthorization(record(ready(u), "rejected"))
  );
});

test("Full receiving roster prevents authorization", u => {
  assert.throws(() =>
    createAuthorization(fillRoster(accepted(u), 40))
  );
});

test("Unknown remaining salary prevents authorization", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  verification.allocation.remainingContractSalaryMillions = null;

  assert.throws(() =>
    createAuthorization(before, verification)
  );
});

test("Invalid payroll allocation prevents authorization", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  verification.allocation.acquiringPayrollIncreaseMillions = 3;

  assert.throws(() =>
    createAuthorization(before, verification)
  );
});

test("Simulated contract authorization supported", u => {
  u.players[0].salaryType = "simulated";

  const before = accepted(u);
  const verification = verificationFixture(before);

  verification.source = "simulated-contract";

  const authorization = createAuthorization(before, verification);

  assert.equal(
    checkAuthorization(before, authorization, verification).valid,
    true
  );
});

test("Authorization creation preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  createAuthorization(before);

  assert.deepEqual(before, original);
});

test("Authorization validation preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);
  const authorization = createAuthorization(before);

  checkAuthorization(before, authorization);

  assert.deepEqual(before, original);
});

test("Authorization validation preserves approval record", u => {
  const before = accepted(u);
  const authorization = createAuthorization(before);
  const original = structuredClone(authorization);

  checkAuthorization(before, authorization);

  assert.deepEqual(authorization, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION AUTHORIZATION TESTS: PASS"
);
