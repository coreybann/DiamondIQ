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

test("Valid thirty-team acquisition successfully executed", u => {
  const result = validatedAcquisition(fullUniverse(u));

  assert.equal(result.teams.length, 30);
  assert.equal(result.players[0].organizationId, 121);
});

test("Incomplete universe rejected", u => {
  assert.throws(() => validatedAcquisition(accepted(u)));
});

test("Universe exceeding thirty organizations rejected", u => {
  const before = fullUniverse(u);

  before.teams.push({
    ...before.teams[0],
    id: 999,
    playerIds: [],
  });

  assert.throws(() => validatedAcquisition(before));
});

test("Duplicate organization identifiers rejected", u => {
  const before = fullUniverse(u);

  before.teams[29].id = before.teams[28].id;

  assert.throws(() => validatedAcquisition(before));
});

test("Duplicate player identifiers rejected", u => {
  const before = fullUniverse(u);

  before.players.push({
    ...before.players[0],
  });

  assert.throws(() => validatedAcquisition(before));
});

test("Unknown player organization rejected", u => {
  const before = fullUniverse(u);

  before.players.push({
    ...before.players[0],
    id: 9001,
    organizationId: 9999,
  });

  assert.throws(() => validatedAcquisition(before));
});

test("Duplicate roster membership rejected", u => {
  const before = fullUniverse(u);

  before.teams[3].playerIds.push(1001);

  assert.throws(() => validatedAcquisition(before));
});

test("Unknown roster player rejected", u => {
  const before = fullUniverse(u);

  before.teams[3].playerIds.push(9999);

  assert.throws(() => validatedAcquisition(before));
});

test("Unrelated player missing from organization rejected", u => {
  const before = fullUniverse(u);

  before.players.push({
    ...before.players[0],
    id: 9001,
    organizationId: before.teams[3].id,
  });

  assert.throws(() => validatedAcquisition(before));
});

test("Incorrect unrelated roster ownership rejected", u => {
  const before = fullUniverse(u);

  before.players.push({
    ...before.players[0],
    id: 9001,
    organizationId: before.teams[3].id,
  });

  before.teams[4].playerIds.push(9001);

  assert.throws(() => validatedAcquisition(before));
});

test("Unassigned player on organization roster rejected", u => {
  const before = fullUniverse(u);

  before.players.push({
    ...before.players[0],
    id: 9001,
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
  });

  before.teams[3].playerIds.push(9001);

  assert.throws(() => validatedAcquisition(before));
});

test("Valid unrelated free agent preserved", u => {
  const before = fullUniverse(u);

  const freeAgent = {
    ...before.players[0],
    id: 9001,
    organizationId: null,
    rosterStatus: "free-agent" as const,
    onFortyMan: false,
    onActiveRoster: false,
  };

  before.players.push(freeAgent);

  const result = validatedAcquisition(before);

  assert.deepEqual(
    result.players.find(p => p.id === 9001),
    freeAgent
  );
});

test("All thirty organizations preserved", u => {
  const before = fullUniverse(u);
  const result = validatedAcquisition(before);

  assert.deepEqual(
    result.teams.map(t => t.id),
    before.teams.map(t => t.id)
  );
});

test("All player identifiers preserved", u => {
  const before = fullUniverse(u);
  const result = validatedAcquisition(before);

  assert.deepEqual(
    result.players.map(p => p.id),
    before.players.map(p => p.id)
  );
});

test("Unrelated organizations remain unchanged", u => {
  const before = fullUniverse(u);
  const result = validatedAcquisition(before);

  assert.deepEqual(
    result.teams.filter(t => t.id !== 147 && t.id !== 121),
    before.teams.filter(t => t.id !== 147 && t.id !== 121)
  );
});

test("Completed acquisition passes universe roster validation", u => {
  const result = validatedAcquisition(fullUniverse(u));

  assert.doesNotThrow(() =>
    validateUniverseRosters(result.teams, result.players)
  );
});

test("Receiving forty-man roster remains within capacity", u => {
  const before = fillRoster(fullUniverse(u), 39);
  const result = validatedAcquisition(before);

  assert.equal(
    result.players.filter(
      p => p.organizationId === 121 && p.onFortyMan
    ).length,
    40
  );
});

test("Full receiving roster still prevents acquisition", u => {
  const before = fillRoster(fullUniverse(u), 40);

  assert.throws(() => validatedAcquisition(before));
});

test("Successful validated acquisition preserves original universe", u => {
  const before = fullUniverse(u);
  const original = structuredClone(before);

  validatedAcquisition(before);

  assert.deepEqual(before, original);
});

test("Rejected invalid universe remains unchanged", u => {
  const before = fullUniverse(u);

  before.teams[3].playerIds.push(9999);

  const original = structuredClone(before);

  assert.throws(() => validatedAcquisition(before));
  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION INTEGRITY TESTS: PASS"
);
