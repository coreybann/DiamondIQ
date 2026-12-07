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

test("Accepted assignment eligible for financial evaluation", u => {
  const result = financials(accepted(u));

  assert.equal(result.eligible, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Known financial data correctly identified", u => {
  const result = financials(accepted(u));

  assert.equal(result.financialDataKnown, true);
  assert.equal(result.status, "allocation-review-required");
});

test("Player and organization identifiers preserved", u => {
  const before = accepted(u);
  const result = financials(before);

  assert.equal(result.playerId, 1001);
  assert.equal(result.originatingTeamId, 147);
  assert.equal(result.acquiringTeamId, 121);
  assert.equal(
    result.winningClaimId,
    before.releaseWaiverClaims![0].id
  );
});

test("Current player salary correctly reported", u => {
  assert.equal(
    financials(accepted(u)).currentSalaryMillions,
    10
  );
});

test("Originating payroll correctly reported", u => {
  const result = financials(accepted(u));

  assert.equal(result.originatingPayrollMillions, 10);
  assert.equal(result.originatingPayrollKnown, true);
});

test("Acquiring payroll correctly reported", u => {
  const result = financials(accepted(u));

  assert.equal(result.acquiringPayrollMillions, 100);
  assert.equal(result.acquiringPayrollKnown, true);
});

test("Listed salary recognized as available financial data", u => {
  u.players[0].salaryType = "listed";

  assert.equal(
    financials(accepted(u)).financialDataKnown,
    true
  );
});

test("Simulated salary recognized as available financial data", u => {
  u.players[0].salaryType = "simulated";

  assert.equal(
    financials(accepted(u)).financialDataKnown,
    true
  );
});

test("Projected salary requires additional review", u => {
  u.players[0].salaryType = "projected";

  const result = financials(accepted(u));

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.financialDataKnown, false);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Unknown salary classification requires review", u => {
  u.players[0].salaryType = "unknown";

  const result = financials(accepted(u));

  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.financialDataKnown, false);
});

test("Missing salary remains unknown", u => {
  u.players[0].salaryMillions = null;

  const result = financials(accepted(u));

  assert.equal(result.currentSalaryMillions, null);
  assert.equal(result.status, "unknown-financial-data");
  assert.equal(result.canExecuteAcquisition, false);
});

test("Unknown originating payroll preserved", u => {
  u.teams[0].payrollKnown = false;

  const result = financials(accepted(u));

  assert.equal(result.originatingPayrollKnown, false);
  assert.equal(result.originatingPayrollMillions, null);
  assert.equal(result.status, "unknown-financial-data");
});

test("Unknown acquiring payroll preserved", u => {
  const before = accepted(u);
  before.teams[1].payrollKnown = false;

  const result = financials(before);

  assert.equal(result.acquiringPayrollKnown, false);
  assert.equal(result.acquiringPayrollMillions, null);
  assert.equal(result.status, "unknown-financial-data");
});

test("Both unknown payrolls preserved", u => {
  const before = accepted(u);

  before.teams[0].payrollKnown = false;
  before.teams[1].payrollKnown = false;

  const result = financials(before);

  assert.equal(result.originatingPayrollMillions, null);
  assert.equal(result.acquiringPayrollMillions, null);
  assert.equal(result.financialDataKnown, false);
});

test("Negative player salary rejected", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = -1;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Nonfinite player salary rejected", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = Infinity;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("NaN player salary rejected", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = NaN;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Negative originating payroll rejected", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = -10;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Negative acquiring payroll rejected", u => {
  const before = accepted(u);
  before.teams[1].payrollMillions = -100;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Nonfinite originating payroll rejected", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = Infinity;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Nonfinite acquiring payroll rejected", u => {
  const before = accepted(u);
  before.teams[1].payrollMillions = NaN;

  assert.equal(
    financials(before).status,
    "invalid-financial-data"
  );
});

test("Zero salary distinguished from unknown salary", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = 0;

  const result = financials(before);

  assert.equal(result.currentSalaryMillions, 0);
  assert.equal(result.financialDataKnown, true);
});

test("Zero payroll distinguished from unknown payroll", u => {
  const before = accepted(u);
  before.teams[1].payrollMillions = 0;

  const result = financials(before);

  assert.equal(result.acquiringPayrollMillions, 0);
  assert.equal(result.acquiringPayrollKnown, true);
});

test("Pending player decision prevents financial eligibility", u => {
  const result = financials(ready(u));

  assert.equal(result.status, "ineligible");
  assert.equal(result.eligible, false);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Rejected assignment prevents financial eligibility", u => {
  const result = financials(
    record(ready(u), "rejected")
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.eligible, false);
});

test("Full receiving roster prevents financial eligibility", u => {
  const result = financials(
    fillRoster(accepted(u), 40)
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.canExecuteAcquisition, false);
});

test("Incorrect ownership prevents financial eligibility", u => {
  const before = accepted(u);
  before.players[0].organizationId = 121;

  assert.equal(financials(before).status, "ineligible");
});

test("Missing selected claim prevents financial eligibility", u => {
  const before = accepted(u);
  before.releaseWaiverClaims = [];

  assert.equal(financials(before).status, "ineligible");
});

test("Unknown release waiver record rejected", u => {
  const result =
    evaluateReleaseWaiverAcquisitionFinancials(
      accepted(u),
      "unknown"
    );

  assert.equal(result.status, "ineligible");
});

test("Retained salary allocation remains unresolved", u => {
  assert.equal(
    financials(accepted(u)).originatingRetainedSalaryMillions,
    null
  );
});

test("Acquiring salary obligation remains unresolved", u => {
  assert.equal(
    financials(accepted(u)).acquiringSalaryObligationMillions,
    null
  );
});

test("Projected payrolls remain unresolved", u => {
  const result = financials(accepted(u));

  assert.equal(
    result.projectedOriginatingPayrollMillions,
    null
  );

  assert.equal(
    result.projectedAcquiringPayrollMillions,
    null
  );
});

test("Known financial data cannot bypass allocation review", u => {
  const result = financials(accepted(u));

  assert.equal(result.financialDataKnown, true);
  assert.equal(result.requiresFinancialReview, true);
  assert.equal(result.canExecuteAcquisition, false);
});

test("Financial evaluation preserves player and organization data", u => {
  const before = accepted(u);

  const players = structuredClone(before.players);
  const teams = structuredClone(before.teams);

  financials(before);

  assert.deepEqual(before.players, players);
  assert.deepEqual(before.teams, teams);
});

test("Original universe preserved after financial evaluation", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  financials(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after invalid financial evaluation", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = -1;

  const original = structuredClone(before);

  financials(before);

  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION FINANCIAL TESTS: PASS"
);
