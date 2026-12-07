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

test("Known remaining salary produces calculated allocation", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.status, "salary-allocation-calculated");
  assert.equal(result.salaryAllocationCalculated, true);
  assert.equal(result.financialDataKnown, true);
});

test("Remaining contractual salary correctly reported", u => {
  assert.equal(
    integrated(accepted(u), 5).remainingContractSalaryMillions,
    5
  );
});

test("Annual salary remains separate from remaining obligation", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.currentSalaryMillions, 10);
  assert.equal(result.remainingContractSalaryMillions, 5);
});

test("Acquiring salary obligation correctly allocated", u => {
  assert.equal(
    integrated(accepted(u), 5).acquiringSalaryObligationMillions,
    5
  );
});

test("Originating remaining obligation correctly allocated", u => {
  assert.equal(
    integrated(accepted(u), 5).originatingRetainedSalaryMillions,
    0
  );
});

test("Waiver fee correctly integrated", u => {
  assert.equal(
    integrated(accepted(u), 5).waiverFeeMillions,
    0.000001
  );
});

test("Waiver fee remains separate from salary obligation", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.acquiringSalaryObligationMillions, 5);
  assert.equal(result.waiverFeeMillions! * 1_000_000, 1);
});

test("Fractional remaining salary correctly allocated", u => {
  const result = integrated(accepted(u), 2.375);

  assert.equal(result.salaryAllocationCalculated, true);
  assert.equal(result.acquiringSalaryObligationMillions, 2.375);
});

test("Zero remaining salary correctly allocated", u => {
  const result = integrated(accepted(u), 0);

  assert.equal(result.salaryAllocationCalculated, true);
  assert.equal(result.remainingContractSalaryMillions, 0);
  assert.equal(result.acquiringSalaryObligationMillions, 0);
  assert.equal(result.originatingRetainedSalaryMillions, 0);
});

test("Remaining obligation can exceed current annual salary", u => {
  const result = integrated(accepted(u), 25);

  assert.equal(result.currentSalaryMillions, 10);
  assert.equal(result.remainingContractSalaryMillions, 25);
  assert.equal(result.acquiringSalaryObligationMillions, 25);
});

test("Total remaining salary obligation conserved", u => {
  const before = accepted(u);

  for (const amount of [0, 0.75, 2.375, 10, 25]) {
    const result = integrated(before, amount);

    assert.equal(
      result.originatingRetainedSalaryMillions! +
        result.acquiringSalaryObligationMillions!,
      amount
    );
  }
});

test("Missing remaining salary requires allocation review", u => {
  const result = integrated(accepted(u));

  assert.equal(result.status, "allocation-review-required");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Unknown remaining salary remains unknown", u => {
  const result = integrated(accepted(u), null);

  assert.equal(result.remainingContractSalaryMillions, null);
  assert.equal(result.acquiringSalaryObligationMillions, null);
  assert.equal(result.originatingRetainedSalaryMillions, null);
  assert.equal(result.waiverFeeMillions, null);
});

test("Negative remaining salary rejected", u => {
  const result = integrated(accepted(u), -1);

  assert.equal(result.status, "invalid-salary-allocation");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Nonfinite remaining salary rejected", u => {
  const before = accepted(u);

  for (const amount of [Infinity, -Infinity, NaN]) {
    const result = integrated(before, amount);

    assert.equal(result.status, "invalid-salary-allocation");
    assert.equal(result.salaryAllocationCalculated, false);
  }
});

test("Invalid allocation cannot create financial obligations", u => {
  const result = integrated(accepted(u), -5);

  assert.equal(result.remainingContractSalaryMillions, null);
  assert.equal(result.originatingRetainedSalaryMillions, null);
  assert.equal(result.acquiringSalaryObligationMillions, null);
  assert.equal(result.waiverFeeMillions, null);
});

test("Unknown current salary prevents allocation", u => {
  u.players[0].salaryMillions = null;

  const result = integrated(accepted(u), 5);

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Projected current salary prevents allocation", u => {
  u.players[0].salaryType = "projected";

  const result = integrated(accepted(u), 5);

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Unknown originating payroll prevents allocation", u => {
  u.teams[0].payrollKnown = false;

  const result = integrated(accepted(u), 5);

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Unknown acquiring payroll prevents allocation", u => {
  const before = accepted(u);
  before.teams[1].payrollKnown = false;

  const result = integrated(before, 5);

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Invalid existing payroll prevents allocation", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = -10;

  const result = integrated(before, 5);

  assert.equal(result.status, "invalid-financial-data");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Pending player decision prevents allocation", u => {
  const result = integrated(ready(u), 5);

  assert.equal(result.status, "ineligible");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Rejected assignment prevents allocation", u => {
  const result = integrated(
    record(ready(u), "rejected"),
    5
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Full receiving roster prevents allocation", u => {
  const result = integrated(
    fillRoster(accepted(u), 40),
    5
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.salaryAllocationCalculated, false);
});

test("Calculated allocation still requires financial review", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.requiresFinancialReview, true);
});

test("Calculated allocation cannot authorize acquisition", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.salaryAllocationCalculated, true);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Projected annual payrolls remain unresolved", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.projectedOriginatingPayrollMillions, null);
  assert.equal(result.projectedAcquiringPayrollMillions, null);
});

test("Existing annual payroll figures preserved", u => {
  const result = integrated(accepted(u), 5);

  assert.equal(result.originatingPayrollMillions, 10);
  assert.equal(result.acquiringPayrollMillions, 100);
});

test("Player ownership and contract information preserved", u => {
  const before = accepted(u);
  const original = structuredClone(before.players);

  integrated(before, 5);

  assert.deepEqual(before.players, original);
});

test("Organization payroll and roster information preserved", u => {
  const before = accepted(u);
  const original = structuredClone(before.teams);

  integrated(before, 5);

  assert.deepEqual(before.teams, original);
});

test("DFA and waiver records remain unchanged", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  integrated(before, 5);

  assert.deepEqual(before.dfaRecords, original.dfaRecords);
  assert.deepEqual(
    before.releaseWaiverRecords,
    original.releaseWaiverRecords
  );
  assert.deepEqual(
    before.releaseWaiverClaims,
    original.releaseWaiverClaims
  );
});

test("Transaction history remains unchanged", u => {
  const before = accepted(u);
  const original = structuredClone(before.transactions);

  integrated(before, 5);

  assert.deepEqual(before.transactions, original);
});

test("Repeated allocation evaluations remain independent", u => {
  const before = accepted(u);

  const first = integrated(before, 5);
  const second = integrated(before, 8);

  assert.equal(first.acquiringSalaryObligationMillions, 5);
  assert.equal(second.acquiringSalaryObligationMillions, 8);
});

test("Original universe preserved after calculated allocation", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  integrated(before, 5);

  assert.deepEqual(before, original);
});

test("Original universe preserved after invalid allocation", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  integrated(before, -5);

  assert.deepEqual(before, original);
});

console.log(
  "\nINTEGRATED RELEASE WAIVER SALARY ALLOCATION TESTS: PASS"
);
