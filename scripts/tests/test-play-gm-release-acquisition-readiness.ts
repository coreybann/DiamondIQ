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

test("Valid acquisition achieves structural readiness", u => {
  const result = acquisitionReadiness(accepted(u));

  assert.equal(result.status, "structurally-ready");
  assert.equal(result.structurallyReady, true);
});

test("Player and organization identifiers preserved", u => {
  const result = acquisitionReadiness(accepted(u));

  assert.equal(result.playerId, 1001);
  assert.equal(result.originatingTeamId, 147);
  assert.equal(result.acquiringTeamId, 121);
});

test("Release record identifier preserved", u => {
  const before = accepted(u);

  assert.equal(
    acquisitionReadiness(before).releaseRecordId,
    recordId(before)
  );
});

test("Winning claim identifier preserved", u => {
  const before = accepted(u);

  assert.equal(
    acquisitionReadiness(before).winningClaimId,
    verificationFixture(before).winningClaimId
  );
});

test("Receiving roster count correctly reported", u => {
  const result = acquisitionReadiness(
    fillRoster(accepted(u), 39)
  );

  assert.equal(result.structurallyReady, true);
  assert.equal(result.receivingFortyManCount, 39);
});

test("Projected originating payroll correctly reported", u => {
  assert.equal(
    acquisitionReadiness(accepted(u))
      .projectedOriginatingPayrollMillions,
    5
  );
});

test("Projected acquiring payroll correctly reported", u => {
  assert.equal(
    acquisitionReadiness(accepted(u))
      .projectedAcquiringPayrollMillions,
    105
  );
});

test("Remaining contractual salary correctly reported", u => {
  assert.equal(
    acquisitionReadiness(accepted(u))
      .remainingContractSalaryMillions,
    25
  );
});

test("Current-season salary transfer correctly reported", u => {
  assert.equal(
    acquisitionReadiness(accepted(u))
      .currentSeasonSalaryTransferMillions,
    5
  );
});

test("Waiver fee correctly reported", u => {
  assert.equal(
    acquisitionReadiness(accepted(u)).waiverFeeMillions,
    0.000001
  );
});

test("Missing verification prevents structural readiness", u => {
  const before = accepted(u);

  const result = evaluateReleaseWaiverAcquisitionReadiness(
    before,
    recordId(before)
  );

  assert.equal(result.status, "financial-verification-required");
  assert.equal(result.structurallyReady, false);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Explicit null verification prevents readiness", u => {
  const before = accepted(u);

  const result = evaluateReleaseWaiverAcquisitionReadiness(
    before,
    recordId(before),
    null
  );

  assert.equal(result.status, "financial-verification-required");
});

test("Incorrect verification identity prevents readiness", u => {
  const result = acquisitionReadiness(accepted(u), {
    playerId: 9999,
  });

  assert.equal(result.status, "invalid-financial-verification");
  assert.equal(result.structurallyReady, false);
});

test("Incorrect winning claim prevents readiness", u => {
  const result = acquisitionReadiness(accepted(u), {
    winningClaimId: "incorrect-claim",
  });

  assert.equal(result.structurallyReady, false);
});

test("Stale financial verification prevents readiness", u => {
  const result = acquisitionReadiness(accepted(u), {
    verifiedDate: "2026-11-14",
  });

  assert.equal(result.status, "invalid-financial-verification");
});

test("Changed player salary prevents readiness", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = 12;

  assert.equal(
    acquisitionReadiness(before).structurallyReady,
    false
  );
});

test("Changed originating payroll prevents readiness", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = 15;

  assert.equal(
    acquisitionReadiness(before).structurallyReady,
    false
  );
});

test("Changed acquiring payroll prevents readiness", u => {
  const before = accepted(u);
  before.teams[1].payrollMillions = 110;

  assert.equal(
    acquisitionReadiness(before).structurallyReady,
    false
  );
});

test("Unknown remaining salary prevents readiness", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  const result = acquisitionReadiness(before, {
    allocation: {
      ...verification.allocation,
      remainingContractSalaryMillions: null,
    },
  });

  assert.equal(result.structurallyReady, false);
});

test("Inconsistent payroll allocation prevents readiness", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  const result = acquisitionReadiness(before, {
    allocation: {
      ...verification.allocation,
      acquiringPayrollIncreaseMillions: 3,
    },
  });

  assert.equal(result.structurallyReady, false);
});

test("Pending player decision prevents readiness", u => {
  const result = acquisitionReadiness(ready(u));

  assert.equal(result.status, "ineligible");
  assert.equal(result.structurallyReady, false);
});

test("Rejected player decision prevents readiness", u => {
  const result = acquisitionReadiness(
    record(ready(u), "rejected")
  );

  assert.equal(result.status, "ineligible");
});

test("Full receiving roster prevents readiness", u => {
  const result = acquisitionReadiness(
    fillRoster(accepted(u), 40)
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.structurallyReady, false);
});

test("Incorrect player ownership prevents readiness", u => {
  const before = accepted(u);
  before.players[0].organizationId = 111;

  assert.equal(
    acquisitionReadiness(before).status,
    "ineligible"
  );
});

test("Unknown release record prevents readiness", u => {
  const result = evaluateReleaseWaiverAcquisitionReadiness(
    accepted(u),
    "unknown-release-record"
  );

  assert.equal(result.status, "ineligible");
});

test("Simulated contract supports structural readiness", u => {
  u.players[0].salaryType = "simulated";

  const result = acquisitionReadiness(accepted(u), {
    source: "simulated-contract",
  });

  assert.equal(result.structurallyReady, true);
});

test("Zero remaining obligation supports structural readiness", u => {
  const result = acquisitionReadiness(accepted(u), {
    allocation: {
      season: 2026,
      remainingContractSalaryMillions: 0,
      currentSeasonSalaryTransferMillions: 0,
      originatingPayrollReductionMillions: 0,
      acquiringPayrollIncreaseMillions: 0,
    },
  });

  assert.equal(result.structurallyReady, true);
  assert.equal(result.remainingContractSalaryMillions, 0);
  assert.equal(result.projectedOriginatingPayrollMillions, 10);
  assert.equal(result.projectedAcquiringPayrollMillions, 100);
});

test("Invalid readiness does not expose projected financials", u => {
  const result = acquisitionReadiness(accepted(u), {
    evidenceReference: "",
  });

  assert.equal(result.projectedOriginatingPayrollMillions, null);
  assert.equal(result.projectedAcquiringPayrollMillions, null);
  assert.equal(result.remainingContractSalaryMillions, null);
  assert.equal(result.currentSeasonSalaryTransferMillions, null);
  assert.equal(result.waiverFeeMillions, null);
});

test("Structural readiness retains financial review requirement", u => {
  const result = acquisitionReadiness(accepted(u));

  assert.equal(result.structurallyReady, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Structural readiness cannot authorize acquisition", u => {
  const result = acquisitionReadiness(accepted(u));

  assert.equal(result.canExecuteAcquisition, false);
});

test("Successful readiness preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  acquisitionReadiness(before);

  assert.deepEqual(before, original);
});

test("Failed readiness preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  acquisitionReadiness(before, {
    playerId: 9999,
  });

  assert.deepEqual(before, original);
});

test("Readiness evaluation preserves verification input", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const original = structuredClone(verification);

  evaluateReleaseWaiverAcquisitionReadiness(
    before,
    recordId(before),
    verification
  );

  assert.deepEqual(verification, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION READINESS TESTS: PASS"
);
