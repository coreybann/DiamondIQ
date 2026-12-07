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

test("Valid payroll reconciliation calculated", u => {
  const result = reconcile(accepted(u));

  assert.equal(result.valid, true);
  assert.equal(
    result.status,
    "payroll-reconciliation-calculated"
  );
  assert.equal(result.reason, null);
});

test("Player and organization identifiers preserved", u => {
  const result = reconcile(accepted(u));

  assert.equal(result.playerId, 1001);
  assert.equal(result.originatingTeamId, 147);
  assert.equal(result.acquiringTeamId, 121);
});

test("Release record identifier preserved", u => {
  const before = accepted(u);

  assert.equal(
    reconcile(before).releaseRecordId,
    recordId(before)
  );
});

test("Franchise season correctly reported", u => {
  assert.equal(reconcile(accepted(u)).season, 2026);
});

test("Current-season salary transfer correctly reported", u => {
  assert.equal(
    reconcile(accepted(u)).currentSeasonSalaryTransferMillions,
    5
  );
});

test("Originating payroll reduction correctly reported", u => {
  assert.equal(
    reconcile(accepted(u)).originatingPayrollReductionMillions,
    5
  );
});

test("Acquiring payroll increase correctly reported", u => {
  assert.equal(
    reconcile(accepted(u)).acquiringPayrollIncreaseMillions,
    5
  );
});

test("Originating projected payroll correctly calculated", u => {
  assert.equal(
    reconcile(accepted(u)).projectedOriginatingPayrollMillions,
    5
  );
});

test("Acquiring projected payroll correctly calculated", u => {
  assert.equal(
    reconcile(accepted(u)).projectedAcquiringPayrollMillions,
    105
  );
});

test("Combined organization payroll conserved", u => {
  const result = reconcile(accepted(u));

  assert.equal(
    result.projectedOriginatingPayrollMillions! +
      result.projectedAcquiringPayrollMillions!,
    110
  );
});

test("Multiyear obligation excluded from annual payroll transfer", u => {
  const result = reconcile(accepted(u), {
    remainingContractSalaryMillions: 50,
  });

  assert.equal(result.valid, true);
  assert.equal(result.projectedOriginatingPayrollMillions, 5);
  assert.equal(result.projectedAcquiringPayrollMillions, 105);
});

test("Fractional payroll adjustments correctly calculated", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: 2.375,
    originatingPayrollReductionMillions: 2.375,
    acquiringPayrollIncreaseMillions: 2.375,
  });

  assert.equal(result.valid, true);
  assert.equal(result.projectedOriginatingPayrollMillions, 7.625);
  assert.equal(result.projectedAcquiringPayrollMillions, 102.375);
});

test("Full annual salary transfer supported", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: 10,
    originatingPayrollReductionMillions: 10,
    acquiringPayrollIncreaseMillions: 10,
  });

  assert.equal(result.valid, true);
  assert.equal(result.projectedOriginatingPayrollMillions, 0);
  assert.equal(result.projectedAcquiringPayrollMillions, 110);
});

test("Zero current-season transfer supported", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: 0,
    originatingPayrollReductionMillions: 0,
    acquiringPayrollIncreaseMillions: 0,
  });

  assert.equal(result.valid, true);
  assert.equal(result.projectedOriginatingPayrollMillions, 10);
  assert.equal(result.projectedAcquiringPayrollMillions, 100);
});

test("Zero remaining contractual obligation supported", u => {
  const result = reconcile(accepted(u), {
    remainingContractSalaryMillions: 0,
    currentSeasonSalaryTransferMillions: 0,
    originatingPayrollReductionMillions: 0,
    acquiringPayrollIncreaseMillions: 0,
  });

  assert.equal(result.valid, true);
});

test("Waiver fee excluded from projected payrolls", u => {
  const result = reconcile(accepted(u));

  assert.equal(result.waiverFeeMillions, 0.000001);
  assert.equal(result.projectedAcquiringPayrollMillions, 105);
});

test("Incorrect allocation season rejected", u => {
  invalidPayrollAllocation(accepted(u), { season: 2027 });
});

test("Fractional allocation season rejected", u => {
  invalidPayrollAllocation(accepted(u), { season: 2026.5 });
});

test("Nonfinite allocation season rejected", u => {
  invalidPayrollAllocation(accepted(u), { season: NaN });
});

test("Unknown current-season transfer requires allocation", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: null,
  });

  assert.equal(result.valid, false);
  assert.equal(result.status, "payroll-allocation-required");
});

test("Unknown originating payroll reduction requires allocation", u => {
  const result = reconcile(accepted(u), {
    originatingPayrollReductionMillions: null,
  });

  assert.equal(result.valid, false);
  assert.equal(result.status, "payroll-allocation-required");
});

test("Unknown acquiring payroll increase requires allocation", u => {
  const result = reconcile(accepted(u), {
    acquiringPayrollIncreaseMillions: null,
  });

  assert.equal(result.valid, false);
  assert.equal(result.status, "payroll-allocation-required");
});

test("Negative current-season salary transfer rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: -1,
  });
});

test("Negative originating payroll reduction rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    originatingPayrollReductionMillions: -1,
  });
});

test("Negative acquiring payroll increase rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    acquiringPayrollIncreaseMillions: -1,
  });
});

test("Nonfinite payroll allocations rejected", u => {
  const before = accepted(u);

  for (const amount of [Infinity, -Infinity, NaN]) {
    invalidPayrollAllocation(before, {
      currentSeasonSalaryTransferMillions: amount,
    });

    invalidPayrollAllocation(before, {
      originatingPayrollReductionMillions: amount,
    });

    invalidPayrollAllocation(before, {
      acquiringPayrollIncreaseMillions: amount,
    });
  }
});

test("Transfer exceeding remaining obligation rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    remainingContractSalaryMillions: 4,
    currentSeasonSalaryTransferMillions: 5,
  });
});

test("Transfer exceeding annual salary rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 11,
  });
});

test("Originating payroll adjustment exceeding annual salary rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    originatingPayrollReductionMillions: 11,
  });
});

test("Acquiring payroll adjustment exceeding annual salary rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    acquiringPayrollIncreaseMillions: 11,
  });
});

test("Unbalanced payroll transfer rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    originatingPayrollReductionMillions: 5,
    acquiringPayrollIncreaseMillions: 4,
  });
});

test("Payroll reduction exceeding existing payroll rejected", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = 4;

  invalidPayrollAllocation(before, {});
});

test("Unknown remaining obligation prevents reconciliation", u => {
  const result = reconcile(accepted(u), {
    remainingContractSalaryMillions: null,
  });

  assert.equal(result.valid, false);
  assert.equal(result.status, "financial-review-required");
});

test("Invalid remaining obligation prevents reconciliation", u => {
  const result = reconcile(accepted(u), {
    remainingContractSalaryMillions: -1,
  });

  assert.equal(result.valid, false);
  assert.equal(result.status, "financial-review-required");
});

test("Unknown player salary prevents reconciliation", u => {
  u.players[0].salaryMillions = null;

  assert.equal(reconcile(accepted(u)).valid, false);
});

test("Projected player salary prevents reconciliation", u => {
  u.players[0].salaryType = "projected";

  assert.equal(reconcile(accepted(u)).valid, false);
});

test("Unknown originating payroll prevents reconciliation", u => {
  u.teams[0].payrollKnown = false;

  assert.equal(reconcile(accepted(u)).valid, false);
});

test("Unknown acquiring payroll prevents reconciliation", u => {
  const before = accepted(u);
  before.teams[1].payrollKnown = false;

  assert.equal(reconcile(before).valid, false);
});

test("Pending player decision prevents reconciliation", u => {
  assert.equal(reconcile(ready(u)).valid, false);
});

test("Rejected assignment prevents reconciliation", u => {
  assert.equal(
    reconcile(record(ready(u), "rejected")).valid,
    false
  );
});

test("Full receiving roster prevents reconciliation", u => {
  assert.equal(
    reconcile(fillRoster(accepted(u), 40)).valid,
    false
  );
});

test("Calculated reconciliation still requires financial review", u => {
  assert.equal(
    reconcile(accepted(u)).requiresFinancialReview,
    true
  );
});

test("Calculated reconciliation cannot authorize acquisition", u => {
  const result = reconcile(accepted(u));

  assert.equal(result.valid, true);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Repeated reconciliation calculations remain independent", u => {
  const before = accepted(u);

  const first = reconcile(before);

  const second = reconcile(before, {
    currentSeasonSalaryTransferMillions: 3,
    originatingPayrollReductionMillions: 3,
    acquiringPayrollIncreaseMillions: 3,
  });

  assert.equal(first.projectedAcquiringPayrollMillions, 105);
  assert.equal(second.projectedAcquiringPayrollMillions, 103);
});

test("Original universe preserved after valid reconciliation", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  reconcile(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after invalid reconciliation", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  invalidPayrollAllocation(before, {
    acquiringPayrollIncreaseMillions: 8,
  });

  assert.deepEqual(before, original);
});

test("Balanced payroll adjustments exceeding salary transfer rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 3,
    originatingPayrollReductionMillions: 5,
    acquiringPayrollIncreaseMillions: 5,
  });
});

test("Balanced payroll adjustments below salary transfer rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 5,
    originatingPayrollReductionMillions: 3,
    acquiringPayrollIncreaseMillions: 3,
  });
});

test("Zero salary transfer cannot produce positive payroll adjustments", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 0,
    originatingPayrollReductionMillions: 5,
    acquiringPayrollIncreaseMillions: 5,
  });
});

test("Positive salary transfer cannot produce zero payroll adjustments", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 5,
    originatingPayrollReductionMillions: 0,
    acquiringPayrollIncreaseMillions: 0,
  });
});

test("Zero remaining obligation cannot produce positive payroll adjustments", u => {
  invalidPayrollAllocation(accepted(u), {
    remainingContractSalaryMillions: 0,
    currentSeasonSalaryTransferMillions: 0,
    originatingPayrollReductionMillions: 5,
    acquiringPayrollIncreaseMillions: 5,
  });
});

test("Matching fractional salary and payroll transfers supported", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: 1.125,
    originatingPayrollReductionMillions: 1.125,
    acquiringPayrollIncreaseMillions: 1.125,
  });

  assert.equal(result.valid, true);
  assert.equal(result.projectedOriginatingPayrollMillions, 8.875);
  assert.equal(result.projectedAcquiringPayrollMillions, 101.125);
});

test("Floating point rounding tolerance preserved", u => {
  const result = reconcile(accepted(u), {
    currentSeasonSalaryTransferMillions: 0.3,
    originatingPayrollReductionMillions: 0.1 + 0.2,
    acquiringPayrollIncreaseMillions: 0.3,
  });

  assert.equal(result.valid, true);
});

test("Material salary allocation discrepancy rejected", u => {
  invalidPayrollAllocation(accepted(u), {
    currentSeasonSalaryTransferMillions: 5,
    originatingPayrollReductionMillions: 5.0001,
    acquiringPayrollIncreaseMillions: 5.0001,
  });
});

test("Inconsistent allocation preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  invalidPayrollAllocation(before, {
    currentSeasonSalaryTransferMillions: 3,
    originatingPayrollReductionMillions: 5,
    acquiringPayrollIncreaseMillions: 5,
  });

  assert.deepEqual(before, original);
});

test("Consistent allocation does not bypass financial verification", u => {
  const result = reconcile(accepted(u));

  assert.equal(result.valid, true);
  assert.equal(result.requiresFinancialReview, true);
  assert.equal(result.canExecuteAcquisition, false);
});

console.log(
  "\nRELEASE WAIVER PAYROLL RECONCILIATION TESTS: PASS"
);
