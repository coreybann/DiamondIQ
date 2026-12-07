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

test("Authorized acquisition successfully executed", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].organizationId, 121);
});

test("Player removed from originating organization", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.teams[0].playerIds.includes(1001), false);
});

test("Player added to acquiring organization", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.teams[1].playerIds.includes(1001), true);
});

test("Player belongs to exactly one organization", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(
    result.teams.filter(t => t.playerIds.includes(1001)).length,
    1
  );
});

test("Player identifier remains unchanged", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].id, 1001);
});

test("Player added to receiving forty-man roster", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].onFortyMan, true);
});

test("Player roster status correctly updated", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].rosterStatus, "40-man");
});

test("Player not automatically added to active roster", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].onActiveRoster, false);
});

test("Receiving roster can reach forty players", u => {
  const result = executeAcquisition(
    fillRoster(accepted(u), 39)
  );

  assert.equal(
    result.players.filter(
      p => p.organizationId === 121 && p.onFortyMan
    ).length,
    40
  );
});

test("Originating payroll correctly reduced", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.teams[0].payrollMillions, 5);
});

test("Acquiring payroll correctly increased", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.teams[1].payrollMillions, 105);
});

test("Combined organization payroll conserved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(
    result.teams[0].payrollMillions +
      result.teams[1].payrollMillions,
    110
  );
});

test("Payroll knowledge classifications preserved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.teams[0].payrollKnown, true);
  assert.equal(result.teams[1].payrollKnown, true);
});

test("Annual player salary preserved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].salaryMillions, 10);
});

test("Player salary classification preserved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.players[0].salaryType, "listed");
});

test("Other player attributes preserved", u => {
  const before = accepted(u);
  const original = structuredClone(before.players[0]);
  const result = executeAcquisition(before);

  assert.deepEqual(result.players[0], {
    ...original,
    organizationId: 121,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });
});

test("Release waiver record resolved as claimed", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.releaseWaiverRecords![0].status, "claimed");
});

test("Release waiver resolution date recorded", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(
    result.releaseWaiverRecords![0].resolvedDate,
    result.currentDate
  );
});

test("Accepted player decision preserved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(
    result.releaseWaiverRecords![0].playerDecision,
    "accepted"
  );
});

test("Player decision date preserved", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.equal(
    result.releaseWaiverRecords![0].playerDecisionDate,
    before.releaseWaiverRecords![0].playerDecisionDate
  );
});

test("Winning release waiver claim accepted", u => {
  const before = accepted(u);
  const claimId = verificationFixture(before).winningClaimId;
  const result = executeAcquisition(before);

  assert.equal(
    result.releaseWaiverClaims!.find(c => c.id === claimId)!.status,
    "accepted"
  );
});

test("Winning claim resolution date recorded", u => {
  const before = accepted(u);
  const claimId = verificationFixture(before).winningClaimId;
  const result = executeAcquisition(before);

  assert.equal(
    result.releaseWaiverClaims!.find(c => c.id === claimId)!.resolvedDate,
    result.currentDate
  );
});

test("Unsuccessful claims remain unchanged", u => {
  const before = accepted(u);
  const original = before.releaseWaiverClaims!.filter(
    c => c.status === "unsuccessful"
  );

  const result = executeAcquisition(before);

  assert.deepEqual(
    result.releaseWaiverClaims!.filter(
      c => c.status === "unsuccessful"
    ),
    original
  );
});

test("Original DFA record resolved", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.dfaRecords![0].status, "claimed");
});

test("DFA acquiring organization recorded", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(result.dfaRecords![0].acquiringTeamId, 121);
});

test("DFA resolution date recorded", u => {
  const result = executeAcquisition(accepted(u));

  assert.equal(
    result.dfaRecords![0].resolvedDate,
    result.currentDate
  );
});

test("Exactly one acquisition transaction appended", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.equal(
    result.transactions.length,
    before.transactions.length + 1
  );
});

test("Transaction identifies both organizations and player", u => {
  const result = executeAcquisition(accepted(u));
  const transaction = result.transactions.at(-1)!;

  assert.deepEqual(transaction.teamIds, [147, 121]);
  assert.deepEqual(transaction.playerIds, [1001]);
});

test("Transaction records financial authorization identifier", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  const result = executeReleaseWaiverAcquisition(
    before,
    recordId(before),
    verification,
    authorization
  );

  assert.ok(
    result.transactions.at(-1)!.description.includes(
      authorization.id
    )
  );
});

test("Existing transaction history preserved", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.deepEqual(
    result.transactions.slice(0, -1),
    before.transactions
  );
});

test("Unrelated organization remains unchanged", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.deepEqual(result.teams[2], before.teams[2]);
});

test("Total player count preserved", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.equal(result.players.length, before.players.length);
});

test("Total organization count preserved", u => {
  const before = accepted(u);
  const result = executeAcquisition(before);

  assert.equal(result.teams.length, before.teams.length);
});

test("Duplicate acquisition execution rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  const result = executeReleaseWaiverAcquisition(
    before,
    recordId(before),
    verification,
    authorization
  );

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      result,
      recordId(result),
      verification,
      authorization
    )
  );
});

test("Invalid authorization prevents execution", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  authorization.releaseRecordId = "incorrect-record";

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    )
  );
});

test("Changed financial allocation prevents execution", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  verification.allocation.remainingContractSalaryMillions = 50;

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    )
  );
});

test("Changed payroll prevents execution", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  before.teams[0].payrollMillions = 15;

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    )
  );
});

test("Receiving roster becoming full prevents execution", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  fillRoster(before, 40);

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    )
  );
});

test("Successful execution preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  executeAcquisition(before);

  assert.deepEqual(before, original);
});

test("Failed execution preserves original universe", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const authorization = createAuthorization(before, verification);

  authorization.id = "";

  const original = structuredClone(before);

  assert.throws(() =>
    executeReleaseWaiverAcquisition(
      before,
      recordId(before),
      verification,
      authorization
    )
  );

  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION EXECUTION TESTS: PASS"
);
