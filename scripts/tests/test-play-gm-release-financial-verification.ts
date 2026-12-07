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

test("Valid confirmed contract verification accepted", u => {
  const result = verifyFinancials(accepted(u));

  assert.equal(result.valid, true);
  assert.equal(result.reason, null);
});

test("Valid simulated contract verification accepted", u => {
  u.players[0].salaryType = "simulated";

  const result = verifyFinancials(accepted(u), {
    source: "simulated-contract",
  });

  assert.equal(result.valid, true);
});

test("Incorrect release record identifier rejected", u => {
  rejectVerification(accepted(u), {
    releaseRecordId: "incorrect-record",
  });
});

test("Incorrect winning claim identifier rejected", u => {
  rejectVerification(accepted(u), {
    winningClaimId: "incorrect-claim",
  });
});

test("Incorrect player identifier rejected", u => {
  rejectVerification(accepted(u), {
    playerId: 9999,
  });
});

test("Incorrect originating organization rejected", u => {
  rejectVerification(accepted(u), {
    originatingTeamId: 111,
  });
});

test("Incorrect acquiring organization rejected", u => {
  rejectVerification(accepted(u), {
    acquiringTeamId: 111,
  });
});

test("Incorrect verification season rejected", u => {
  rejectVerification(accepted(u), {
    season: 2027,
  });
});

test("Incorrect allocation season rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      season: 2027,
    },
  });
});

test("Outdated financial verification rejected", u => {
  rejectVerification(accepted(u), {
    verifiedDate: "2026-11-14",
  });
});

test("Future financial verification rejected", u => {
  rejectVerification(accepted(u), {
    verifiedDate: "2026-11-16",
  });
});

test("Malformed verification date rejected", u => {
  rejectVerification(accepted(u), {
    verifiedDate: "invalid-date",
  });
});

test("Impossible calendar date rejected", u => {
  rejectVerification(accepted(u), {
    verifiedDate: "2026-02-30",
  });
});

test("Unsupported verification source rejected", u => {
  rejectVerification(accepted(u), {
    source: "unsupported" as ReleaseWaiverFinancialVerification["source"],
  });
});

test("Empty evidence reference rejected", u => {
  rejectVerification(accepted(u), {
    evidenceReference: "",
  });
});

test("Whitespace evidence reference rejected", u => {
  rejectVerification(accepted(u), {
    evidenceReference: "   ",
  });
});

test("Confirmed contract cannot use simulated salary", u => {
  u.players[0].salaryType = "simulated";

  rejectVerification(accepted(u));
});

test("Simulated contract cannot use listed salary", u => {
  rejectVerification(accepted(u), {
    source: "simulated-contract",
  });
});

test("Projected salary cannot establish verification", u => {
  u.players[0].salaryType = "projected";

  rejectVerification(accepted(u));
});

test("Unknown salary classification rejected", u => {
  u.players[0].salaryType = "unknown";

  rejectVerification(accepted(u));
});

test("Missing player salary prevents verification", u => {
  u.players[0].salaryMillions = null;

  rejectVerification(accepted(u));
});

test("Unknown originating payroll prevents verification", u => {
  u.teams[0].payrollKnown = false;

  rejectVerification(accepted(u));
});

test("Unknown acquiring payroll prevents verification", u => {
  const before = accepted(u);
  before.teams[1].payrollKnown = false;

  rejectVerification(before);
});

test("Changed player salary invalidates verification", u => {
  const before = accepted(u);
  before.players[0].salaryMillions = 12;

  rejectVerification(before);
});

test("Changed originating payroll invalidates verification", u => {
  const before = accepted(u);
  before.teams[0].payrollMillions = 15;

  rejectVerification(before);
});

test("Changed acquiring payroll invalidates verification", u => {
  const before = accepted(u);
  before.teams[1].payrollMillions = 110;

  rejectVerification(before);
});

test("Unknown remaining contractual obligation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      remainingContractSalaryMillions: null,
    },
  });
});

test("Negative remaining contractual obligation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      remainingContractSalaryMillions: -1,
    },
  });
});

test("Unbalanced payroll allocation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      acquiringPayrollIncreaseMillions: 3,
    },
  });
});

test("Inconsistent salary transfer rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      currentSeasonSalaryTransferMillions: 3,
    },
  });
});

test("Transfer exceeding remaining obligation rejected", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);

  rejectVerification(before, {
    allocation: {
      ...verification.allocation,
      remainingContractSalaryMillions: 4,
    },
  });
});

test("Zero contractual obligation supported", u => {
  const before = accepted(u);

  const result = verifyFinancials(before, {
    allocation: {
      season: 2026,
      remainingContractSalaryMillions: 0,
      currentSeasonSalaryTransferMillions: 0,
      originatingPayrollReductionMillions: 0,
      acquiringPayrollIncreaseMillions: 0,
    },
  });

  assert.equal(result.valid, true);
});

test("Pending player decision prevents verification", u => {
  rejectVerification(ready(u));
});

test("Rejected player assignment prevents verification", u => {
  rejectVerification(record(ready(u), "rejected"));
});

test("Full receiving roster prevents verification", u => {
  rejectVerification(fillRoster(accepted(u), 40));
});

test("Incorrect player ownership prevents verification", u => {
  const before = accepted(u);
  before.players[0].organizationId = 111;

  rejectVerification(before);
});

test("Successful structural verification retains review requirement", u => {
  const result = verifyFinancials(accepted(u));

  assert.equal(result.valid, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Valid verification preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  verifyFinancials(before);

  assert.deepEqual(before, original);
});

test("Invalid verification preserves original universe", u => {
  const before = accepted(u);
  const original = structuredClone(before);

  rejectVerification(before, {
    playerId: 9999,
  });

  assert.deepEqual(before, original);
});

test("Verification input remains unchanged", u => {
  const before = accepted(u);
  const verification = verificationFixture(before);
  const original = structuredClone(verification);

  validateReleaseWaiverFinancialVerification(
    before,
    recordId(before),
    verification
  );

  assert.deepEqual(verification, original);
});

console.log(
  "\nRELEASE WAIVER FINANCIAL VERIFICATION TESTS: PASS"
);
