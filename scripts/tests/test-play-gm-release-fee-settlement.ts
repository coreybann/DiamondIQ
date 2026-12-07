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


import { settleReleaseWaiverFee } from "../../src/lib/play-gm/settleReleaseWaiverFee";

function completedAcquisition(u: GMUniverse): GMUniverse {
  return validatedAcquisition(fullUniverse(u));
}

function settleFee(u: GMUniverse): GMUniverse {
  return settleReleaseWaiverFee(
    u,
    u.releaseWaiverAcquisitionAccounting![0].id
  );
}

test("Pending waiver fee successfully settled", u => {
  const result = settleFee(completedAcquisition(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeSettlementStatus,
    "settled"
  );
});

test("Settlement date correctly recorded", u => {
  const result = settleFee(completedAcquisition(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeSettlementDate,
    result.currentDate
  );
});

test("Acquiring organization recorded as paying team", u => {
  const result = settleFee(completedAcquisition(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeePayingTeamId,
    121
  );
});

test("Originating organization recorded as receiving team", u => {
  const result = settleFee(completedAcquisition(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeReceivingTeamId,
    147
  );
});

test("Original waiver fee amount preserved", u => {
  const result = settleFee(completedAcquisition(u));

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeMillions,
    0.000001
  );
});

test("Settlement on acquisition date supported", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeSettlementDate,
    before.releaseWaiverAcquisitionAccounting![0]
      .acquisitionDate
  );
});

test("Later settlement date supported", u => {
  const before = completedAcquisition(u);
  before.currentDate = "2026-11-20";

  const result = settleFee(before);

  assert.equal(
    result.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeSettlementDate,
    "2026-11-20"
  );
});

test("Settlement before acquisition rejected", u => {
  const before = completedAcquisition(u);
  before.currentDate = "2026-11-14";

  assert.throws(() => settleFee(before));
});

test("Malformed settlement date rejected", u => {
  const before = completedAcquisition(u);
  before.currentDate = "invalid-date";

  assert.throws(() => settleFee(before));
});

test("Impossible settlement date rejected", u => {
  const before = completedAcquisition(u);
  before.currentDate = "2026-11-31";

  assert.throws(() => settleFee(before));
});

test("Invalid acquisition date rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverAcquisitionAccounting![0]
    .acquisitionDate = "invalid-date";

  assert.throws(() => settleFee(before));
});

test("Duplicate fee settlement rejected", u => {
  const result = settleFee(completedAcquisition(u));

  assert.throws(() => settleFee(result));
});

test("Unknown accounting identifier rejected", u => {
  assert.throws(() =>
    settleReleaseWaiverFee(
      completedAcquisition(u),
      "unknown-accounting"
    )
  );
});

test("Missing accounting history rejected", u => {
  const before = completedAcquisition(u);
  const id = before.releaseWaiverAcquisitionAccounting![0].id;

  delete before.releaseWaiverAcquisitionAccounting;

  assert.throws(() => settleReleaseWaiverFee(before, id));
});

test("Duplicate accounting identifiers rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverAcquisitionAccounting!.push({
    ...before.releaseWaiverAcquisitionAccounting![0],
  });

  assert.throws(() => settleFee(before));
});

test("Pending fee with settlement date rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverAcquisitionAccounting![0]
    .waiverFeeSettlementDate = before.currentDate;

  assert.throws(() => settleFee(before));
});

test("Pending fee with paying organization rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverAcquisitionAccounting![0]
    .waiverFeePayingTeamId = 121;

  assert.throws(() => settleFee(before));
});

test("Pending fee with receiving organization rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverAcquisitionAccounting![0]
    .waiverFeeReceivingTeamId = 147;

  assert.throws(() => settleFee(before));
});

test("Invalid fee amounts rejected", u => {
  const before = completedAcquisition(u);

  for (const amount of [
    0,
    -1,
    NaN,
    Infinity,
    -Infinity,
  ]) {
    before.releaseWaiverAcquisitionAccounting![0]
      .waiverFeeMillions = amount;

    assert.throws(() => settleFee(before));
  }
});

test("Missing linked release record rejected", u => {
  const before = completedAcquisition(u);
  before.releaseWaiverRecords = [];

  assert.throws(() => settleFee(before));
});

test("Duplicate linked release record rejected", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  assert.throws(() => settleFee(before));
});

test("Unresolved acquisition prevents settlement", u => {
  const before = completedAcquisition(u);

  before.releaseWaiverRecords![0].status =
    "awaiting-player-decision";

  assert.throws(() => settleFee(before));
});

test("Incorrect linked player rejected", u => {
  const before = completedAcquisition(u);
  before.releaseWaiverRecords![0].playerId = 9999;

  assert.throws(() => settleFee(before));
});

test("Incorrect originating organization rejected", u => {
  const before = completedAcquisition(u);
  before.releaseWaiverRecords![0].originatingTeamId = 111;

  assert.throws(() => settleFee(before));
});

test("Incorrect acquiring organization rejected", u => {
  const before = completedAcquisition(u);
  before.releaseWaiverRecords![0].claimingTeamId = 111;

  assert.throws(() => settleFee(before));
});

test("Incorrect acquisition resolution date rejected", u => {
  const before = completedAcquisition(u);
  before.releaseWaiverRecords![0].resolvedDate = "2026-11-16";

  assert.throws(() => settleFee(before));
});

test("Missing paying organization rejected", u => {
  const before = completedAcquisition(u);

  before.teams = before.teams.filter(t => t.id !== 121);

  assert.throws(() => settleFee(before));
});

test("Missing receiving organization rejected", u => {
  const before = completedAcquisition(u);

  before.teams = before.teams.filter(t => t.id !== 147);

  assert.throws(() => settleFee(before));
});

test("Duplicate paying organization rejected", u => {
  const before = completedAcquisition(u);

  before.teams.push({
    ...before.teams.find(t => t.id === 121)!,
  });

  assert.throws(() => settleFee(before));
});

test("Settlement preserves all organization payrolls", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(result.teams, before.teams);
});

test("Settlement preserves all player attributes", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(result.players, before.players);
});

test("Settlement preserves release waiver records", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(
    result.releaseWaiverRecords,
    before.releaseWaiverRecords
  );
});

test("Settlement preserves release waiver claims", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(
    result.releaseWaiverClaims,
    before.releaseWaiverClaims
  );
});

test("Settlement preserves DFA records", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(result.dfaRecords, before.dfaRecords);
});

test("Settlement preserves original financial accounting", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(
    result.releaseWaiverAcquisitionAccounting![0],
    {
      ...before.releaseWaiverAcquisitionAccounting![0],
      waiverFeeSettlementStatus: "settled",
      waiverFeeSettlementDate: before.currentDate,
      waiverFeePayingTeamId: 121,
      waiverFeeReceivingTeamId: 147,
    }
  );
});

test("Exactly one settlement transaction appended", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.equal(
    result.transactions.length,
    before.transactions.length + 1
  );
});

test("Settlement transaction identifies participating organizations", u => {
  const result = settleFee(completedAcquisition(u));
  const transaction = result.transactions.at(-1)!;

  assert.deepEqual(transaction.teamIds, [121, 147]);
  assert.deepEqual(transaction.playerIds, [1001]);
});

test("Settlement transaction records dollar amount", u => {
  const result = settleFee(completedAcquisition(u));

  assert.ok(
    result.transactions.at(-1)!.description.includes("$1.00")
  );
});

test("Existing transaction history preserved", u => {
  const before = completedAcquisition(u);
  const result = settleFee(before);

  assert.deepEqual(
    result.transactions.slice(0, -1),
    before.transactions
  );
});

test("Settlement survives JSON serialization", u => {
  const result = settleFee(completedAcquisition(u));
  const restored = JSON.parse(JSON.stringify(result));

  assert.deepEqual(
    restored.releaseWaiverAcquisitionAccounting,
    result.releaseWaiverAcquisitionAccounting
  );
});

test("Successful settlement preserves original universe", u => {
  const before = completedAcquisition(u);
  const original = structuredClone(before);

  settleFee(before);

  assert.deepEqual(before, original);
});

test("Rejected settlement preserves original universe", u => {
  const before = settleFee(completedAcquisition(u));
  const original = structuredClone(before);

  assert.throws(() => settleFee(before));
  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER FEE SETTLEMENT TESTS: PASS"
);
