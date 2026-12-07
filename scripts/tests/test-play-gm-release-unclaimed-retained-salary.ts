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

test("Cleared release creates retained salary obligation", u => {
  const result = buildRetained(clearedUnclaimed(u));

  assert.ok(result.id);
  assert.equal(result.source, "release");
});

test("Correct originating organization recorded", u => {
  assert.equal(
    buildRetained(clearedUnclaimed(u)).teamId,
    147
  );
});

test("Correct player recorded", u => {
  assert.equal(
    buildRetained(clearedUnclaimed(u)).playerId,
    1001
  );
});

test("Correct release record linked", u => {
  const before = clearedUnclaimed(u);

  assert.equal(
    buildRetained(before).sourceRecordId,
    recordId(before)
  );
});

test("Correct season and creation date recorded", u => {
  const before = clearedUnclaimed(u);
  const result = buildRetained(before);

  assert.equal(result.season, before.season);
  assert.equal(result.createdDate, before.currentDate);
});

test("Known annual salary preserved", u => {
  assert.equal(
    buildRetained(clearedUnclaimed(u)).annualSalaryMillions,
    10
  );
});

test("Simulated annual salary supported", u => {
  u.players[0].salaryType = "simulated";

  assert.equal(
    buildRetained(clearedUnclaimed(u)).annualSalaryMillions,
    10
  );
});

test("Projected annual salary remains unverified", u => {
  u.players[0].salaryType = "projected";

  assert.equal(
    buildRetained(clearedUnclaimed(u)).annualSalaryMillions,
    null
  );
});

test("Unknown annual salary preserved as unknown", u => {
  u.players[0].salaryMillions = null;
  u.players[0].salaryType = "unknown";

  assert.equal(
    buildRetained(clearedUnclaimed(u)).annualSalaryMillions,
    null
  );
});

test("Unknown guaranteed obligation remains unknown", u => {
  const result = buildRetained(clearedUnclaimed(u));

  assert.equal(result.remainingGuaranteedSalaryMillions, null);
  assert.equal(result.totalRetainedSalaryMillions, null);
  assert.equal(result.retainedSalaryMillions, null);
});

test("Known guaranteed obligation preserved", u => {
  const result = buildRetained(clearedUnclaimed(u), 25);

  assert.equal(result.remainingGuaranteedSalaryMillions, 25);
  assert.equal(result.totalRetainedSalaryMillions, 25);
});

test("Multiyear obligation exceeding annual salary supported", u => {
  const result = buildRetained(clearedUnclaimed(u), 50);

  assert.equal(result.annualSalaryMillions, 10);
  assert.equal(result.totalRetainedSalaryMillions, 50);
});

test("Explicit zero guaranteed obligation supported", u => {
  const result = buildRetained(clearedUnclaimed(u), 0);

  assert.equal(result.remainingGuaranteedSalaryMillions, 0);
  assert.equal(result.totalRetainedSalaryMillions, 0);
  assert.equal(result.status, "requires-review");
});

test("Fractional guaranteed salary supported", u => {
  const result = buildRetained(clearedUnclaimed(u), 2.75);

  assert.equal(result.totalRetainedSalaryMillions, 2.75);
});

test("No salary forfeiture automatically assumed", u => {
  const result = buildRetained(clearedUnclaimed(u), 25);

  assert.equal(result.totalForfeitedSalaryMillions, null);
});

test("Current-season retained salary remains unallocated", u => {
  const result = buildRetained(clearedUnclaimed(u), 25);

  assert.equal(result.retainedSalaryMillions, null);
  assert.equal(result.seasonAllocations, undefined);
});

test("Existing payroll inclusion remains unverified", u => {
  const result = buildRetained(clearedUnclaimed(u), 25);

  assert.equal(result.payrollIncludedSalaryMillions, null);
});

test("Known obligation still requires financial review", u => {
  assert.equal(
    buildRetained(clearedUnclaimed(u), 25).status,
    "requires-review"
  );
});

test("Unknown obligation requires financial review", u => {
  assert.equal(
    buildRetained(clearedUnclaimed(u)).status,
    "requires-review"
  );
});

test("Invalid guaranteed salary amounts rejected", u => {
  const before = clearedUnclaimed(u);

  for (const amount of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => buildRetained(before, amount));
  }
});

test("Invalid annual salary amounts rejected", u => {
  const before = clearedUnclaimed(u);

  for (const amount of [-1, NaN, Infinity, -Infinity]) {
    before.players[0].salaryMillions = amount;

    assert.throws(() => buildRetained(before, 25));
  }
});

test("Duplicate release salary obligation rejected", u => {
  const before = clearedUnclaimed(u);

  before.retainedSalaryObligations = [
    buildRetained(before, 25),
  ];

  assert.throws(
    () => buildRetained(before, 25),
    /already exists/
  );
});

test("Unrelated retained salary obligation permitted", u => {
  const before = clearedUnclaimed(u);

  before.retainedSalaryObligations = [{
    ...buildRetained(before, 25),
    sourceRecordId: "historical-release",
  }];

  assert.doesNotThrow(() => buildRetained(before, 25));
});

test("Active release waivers prevent obligation creation", u => {
  assert.throws(() => buildRetained(placed(u), 25));
});

test("Accepted waiver claim prevents unclaimed obligation", u => {
  assert.throws(() => buildRetained(accepted(u), 25));
});

test("Rejected waiver claim requires separate processing", u => {
  assert.throws(() =>
    buildRetained(record(ready(u), "rejected"), 25)
  );
});

test("Unknown release record rejected", u => {
  assert.throws(() =>
    buildUnclaimedReleaseRetainedSalary(
      clearedUnclaimed(u),
      "unknown-release",
      25
    )
  );
});

test("Obligation builder preserves player ownership", u => {
  const before = clearedUnclaimed(u);

  buildRetained(before, 25);

  assert.equal(before.players[0].organizationId, 147);
});

test("Obligation builder preserves organization payroll", u => {
  const before = clearedUnclaimed(u);
  const original = structuredClone(before.teams);

  buildRetained(before, 25);

  assert.deepEqual(before.teams, original);
});

test("Obligation builder preserves original universe", u => {
  const before = clearedUnclaimed(u);
  const original = structuredClone(before);

  buildRetained(before, 25);

  assert.deepEqual(before, original);
});

test("Obligation survives JSON serialization", u => {
  const result = buildRetained(clearedUnclaimed(u), 25);

  assert.deepEqual(
    JSON.parse(JSON.stringify(result)),
    result
  );
});

console.log(
  "\nUNCLAIMED RELEASE RETAINED SALARY TESTS: PASS"
);
