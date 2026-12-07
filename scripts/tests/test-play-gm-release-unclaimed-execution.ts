import { signFreeAgent } from "../../src/lib/play-gm/signFreeAgent";
import { canSignFreeAgent } from "../../src/lib/play-gm/canSignFreeAgent";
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


import { executeUnclaimedRelease } from "../../src/lib/play-gm/executeUnclaimedRelease";

function releaseUniverse(u: GMUniverse): GMUniverse {
  const result = clearedUnclaimed(u);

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

function releasePlayer(
  u: GMUniverse,
  remaining: number | null = null
): GMUniverse {
  return executeUnclaimedRelease(
    u,
    recordId(u),
    remaining
  );
}

test("Eligible unclaimed player successfully released", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.releaseWaiverRecords![0].status,
    "released"
  );
});

test("Released player becomes free agent", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.players[0].rosterStatus, "free-agent");
});

test("Released player no longer has organization ownership", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.players[0].organizationId, null);
});

test("Released player removed from originating organization", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.teams.find(t => t.id === 147)!
      .playerIds.includes(1001),
    false
  );
});

test("Released player belongs to no organization roster", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.teams.some(t => t.playerIds.includes(1001)),
    false
  );
});

test("Released player remains outside forty-man roster", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.players[0].onFortyMan, false);
});

test("Released player remains outside active roster", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.players[0].onActiveRoster, false);
});

test("Former salary removed from free-agent player record", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.players[0].salaryMillions, null);
  assert.equal(result.players[0].salaryType, "unknown");
});

test("Player identity and unrelated attributes preserved", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before);

  assert.deepEqual(result.players[0], {
    ...before.players[0],
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Free agent",
  });
});

test("Total player count preserved", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before);

  assert.equal(result.players.length, before.players.length);
});

test("All thirty organizations preserved", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.teams.length, 30);
});

test("Release waiver resolution date recorded", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.releaseWaiverRecords![0].resolvedDate,
    result.currentDate
  );
});

test("Linked DFA record finalized", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.dfaRecords![0].status, "released");
});

test("DFA resolution date correctly recorded", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.dfaRecords![0].resolvedDate,
    result.currentDate
  );
});

test("No acquiring organization recorded", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.dfaRecords![0].acquiringTeamId, null);
  assert.equal(
    result.releaseWaiverRecords![0].claimingTeamId,
    null
  );
});

test("Exactly one retained salary obligation created", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(result.retainedSalaryObligations!.length, 1);
});

test("Former annual salary preserved in retained obligation", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(
    result.retainedSalaryObligations![0].annualSalaryMillions,
    10
  );
});

test("Remaining guaranteed salary preserved", u => {
  const result = releasePlayer(releaseUniverse(u), 25);
  const obligation = result.retainedSalaryObligations![0];

  assert.equal(obligation.remainingGuaranteedSalaryMillions, 25);
  assert.equal(obligation.totalRetainedSalaryMillions, 25);
});

test("Unknown guaranteed salary remains unknown", u => {
  const result = releasePlayer(releaseUniverse(u));
  const obligation = result.retainedSalaryObligations![0];

  assert.equal(obligation.remainingGuaranteedSalaryMillions, null);
  assert.equal(obligation.totalRetainedSalaryMillions, null);
});

test("Retained salary correctly assigned to former organization", u => {
  const result = releasePlayer(releaseUniverse(u), 25);
  const obligation = result.retainedSalaryObligations![0];

  assert.equal(obligation.teamId, 147);
  assert.equal(obligation.playerId, 1001);
  assert.equal(obligation.source, "release");
});

test("Retained salary correctly linked to release record", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before, 25);

  assert.equal(
    result.retainedSalaryObligations![0].sourceRecordId,
    recordId(before)
  );
});

test("Retained salary requires financial review", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(
    result.retainedSalaryObligations![0].status,
    "requires-review"
  );
});

test("Originating numerical payroll preserved", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(
    result.teams.find(t => t.id === 147)!.payrollMillions,
    10
  );
});

test("Originating payroll marked unverified", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(
    result.teams.find(t => t.id === 147)!.payrollKnown,
    false
  );
});

test("All unrelated organizations preserved", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before, 25);

  assert.deepEqual(
    result.teams.filter(t => t.id !== 147),
    before.teams.filter(t => t.id !== 147)
  );
});

test("Existing retained salary history preserved", u => {
  const before = releaseUniverse(u);

  const historical = {
    ...buildRetained(before, 15),
    sourceRecordId: "historical-release",
  };

  before.retainedSalaryObligations = [historical];

  const result = releasePlayer(before, 25);

  assert.equal(result.retainedSalaryObligations!.length, 2);
  assert.deepEqual(
    result.retainedSalaryObligations![0],
    historical
  );
});

test("Exactly one release transaction appended", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before);

  assert.equal(
    result.transactions.length,
    before.transactions.length + 1
  );
});

test("Release transaction identifies player and organization", u => {
  const result = releasePlayer(releaseUniverse(u));
  const transaction = result.transactions.at(-1)!;

  assert.deepEqual(transaction.teamIds, [147]);
  assert.deepEqual(transaction.playerIds, [1001]);
  assert.equal(transaction.date, result.currentDate);
});

test("Release transaction identifies free-agent conversion", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.ok(
    result.transactions.at(-1)!.description.includes("free agent")
  );
});

test("Existing transaction history preserved", u => {
  const before = releaseUniverse(u);
  const result = releasePlayer(before);

  assert.deepEqual(
    result.transactions.slice(0, -1),
    before.transactions
  );
});

test("Duplicate release execution rejected", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.throws(() => releasePlayer(result));
});

test("Duplicate retained salary obligation rejected", u => {
  const before = releaseUniverse(u);

  before.retainedSalaryObligations = [
    buildRetained(before, 25),
  ];

  assert.throws(() => releasePlayer(before, 25));
});

test("Invalid guaranteed salary rejected", u => {
  const before = releaseUniverse(u);

  for (const amount of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => releasePlayer(before, amount));
  }
});

test("Incomplete thirty-team universe rejected", u => {
  assert.throws(() => releasePlayer(clearedUnclaimed(u)));
});

test("Invalid unrelated roster membership rejected", u => {
  const before = releaseUniverse(u);

  before.teams.find(t => t.id === 121)!
    .playerIds.push(999999);

  assert.throws(() => releasePlayer(before));
});

test("Unknown release record rejected", u => {
  const before = releaseUniverse(u);

  assert.throws(() =>
    executeUnclaimedRelease(before, "unknown-release")
  );
});

test("Active release waivers prevent execution", u => {
  const before = releaseUniverse(u);

  before.releaseWaiverRecords![0].status =
    "on-release-waivers";

  assert.throws(() => releasePlayer(before));
});

test("Unknown former salary preserved in obligation", u => {
  const before = releaseUniverse(u);

  before.players[0].salaryMillions = null;
  before.players[0].salaryType = "unknown";

  const result = releasePlayer(before);

  assert.equal(
    result.retainedSalaryObligations![0].annualSalaryMillions,
    null
  );
});

test("Successful release preserves original universe", u => {
  const before = releaseUniverse(u);
  const original = structuredClone(before);

  releasePlayer(before, 25);

  assert.deepEqual(before, original);
});

test("Rejected release preserves original universe", u => {
  const before = releaseUniverse(u);
  const original = structuredClone(before);

  assert.throws(() => releasePlayer(before, -1));
  assert.deepEqual(before, original);
});

test("Completed release survives JSON serialization", u => {
  const result = releasePlayer(releaseUniverse(u), 25);
  const restored = JSON.parse(JSON.stringify(result));

  assert.deepEqual(restored, result);
});

test("Released player receives free-agent contract status", u => {
  const before = releaseUniverse(u);
  before.players[0].contractStatus = "Guaranteed contract";

  const result = releasePlayer(before, 25);

  assert.equal(
    result.players[0].contractStatus,
    "Free agent"
  );
});

test("Contract conversion preserves guaranteed salary obligation", u => {
  const before = releaseUniverse(u);
  before.players[0].contractStatus = "Guaranteed contract";

  const result = releasePlayer(before, 25);

  assert.equal(result.players[0].contractStatus, "Free agent");
  assert.equal(result.players[0].salaryMillions, null);

  assert.equal(
    result.retainedSalaryObligations![0]
      .remainingGuaranteedSalaryMillions,
    25
  );
});

test("Contract conversion preserves original player record", u => {
  const before = releaseUniverse(u);
  before.players[0].contractStatus = "Guaranteed contract";

  releasePlayer(before, 25);

  assert.equal(
    before.players[0].contractStatus,
    "Guaranteed contract"
  );
});

test("Unknown contract status converts without inventing obligations", u => {
  const before = releaseUniverse(u);
  before.players[0].contractStatus = "Unknown";

  const result = releasePlayer(before);

  assert.equal(result.players[0].contractStatus, "Free agent");

  assert.equal(
    result.retainedSalaryObligations![0]
      .remainingGuaranteedSalaryMillions,
    null
  );
});

test("Released player registered in free-agent market", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(result.freeAgentCandidates!.length, 1);
  assert.equal(result.freeAgentCandidates![0].playerId, 1001);
});

test("Free-agent candidate contains correct player name", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.freeAgentCandidates![0].name,
    result.players[0].name
  );
});

test("Former organization correctly recorded", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.freeAgentCandidates![0].formerTeam,
    "NYY"
  );
});

test("Released player immediately available", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.freeAgentCandidates![0].availability,
    "available"
  );
});

test("Released player has no reported signing organization", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.freeAgentCandidates![0].reportedSigningTeam,
    null
  );
});

test("Released player eligible to negotiate new contract", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    canSignFreeAgent(result, 1001).eligible,
    true
  );
});

test("Player cannot negotiate before release execution", u => {
  const before = releaseUniverse(u);

  assert.equal(
    canSignFreeAgent(before, 1001).eligible,
    false
  );
});

test("Legacy universe without candidate list supported", u => {
  const before = releaseUniverse(u);
  delete before.freeAgentCandidates;

  const result = releasePlayer(before);

  assert.equal(result.freeAgentCandidates!.length, 1);
});

test("Existing empty candidate list supported", u => {
  const before = releaseUniverse(u);
  before.freeAgentCandidates = [];

  const result = releasePlayer(before);

  assert.equal(result.freeAgentCandidates!.length, 1);
});

test("Stale candidate replaced with available candidate", u => {
  const before = releaseUniverse(u);

  before.freeAgentCandidates = [{
    playerId: 1001,
    name: "Stale Player Name",
    formerTeam: "BOS",
    reportedSigningTeam: "NYY",
    availability: "available",
    evidence: [],
  }];

  const result = releasePlayer(before);
  const candidate = result.freeAgentCandidates![0];

  assert.equal(result.freeAgentCandidates!.length, 1);
  assert.equal(candidate.name, before.players[0].name);
  assert.equal(candidate.formerTeam, "NYY");
  assert.equal(candidate.reportedSigningTeam, null);
  assert.equal(candidate.availability, "available");
});

test("Duplicate candidate entries consolidated", u => {
  const before = releaseUniverse(u);

  const candidate = {
    playerId: 1001,
    name: before.players[0].name,
    formerTeam: "NYY",
    reportedSigningTeam: null,
    availability: "available" as const,
    evidence: [],
  };

  before.freeAgentCandidates = [
    candidate,
    { ...candidate },
  ];

  const result = releasePlayer(before);

  assert.equal(
    result.freeAgentCandidates!.filter(
      entry => entry.playerId === 1001
    ).length,
    1
  );
});

test("Unrelated free-agent candidates preserved", u => {
  const before = releaseUniverse(u);

  const unrelated = {
    playerId: 9999,
    name: "Unrelated Free Agent",
    formerTeam: "BOS",
    reportedSigningTeam: null,
    availability: "available" as const,
    evidence: [],
  };

  before.freeAgentCandidates = [unrelated];

  const result = releasePlayer(before);

  assert.equal(result.freeAgentCandidates!.length, 2);

  assert.deepEqual(
    result.freeAgentCandidates!.find(
      entry => entry.playerId === 9999
    ),
    unrelated
  );
});

test("Market registration preserves retained salary obligation", u => {
  const result = releasePlayer(releaseUniverse(u), 25);

  assert.equal(canSignFreeAgent(result, 1001).eligible, true);

  assert.equal(
    result.retainedSalaryObligations![0]
      .totalRetainedSalaryMillions,
    25
  );
});

test("Unknown retained salary does not prevent negotiation", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(canSignFreeAgent(result, 1001).eligible, true);

  assert.equal(
    result.retainedSalaryObligations![0]
      .totalRetainedSalaryMillions,
    null
  );
});

test("Unconditional release uses correct transaction type", u => {
  const result = releasePlayer(releaseUniverse(u));

  assert.equal(
    result.transactions.at(-1)!.type,
    "release"
  );
});

test("Free-agent registration preserves original candidate list", u => {
  const before = releaseUniverse(u);
  before.freeAgentCandidates = [];

  releasePlayer(before);

  assert.deepEqual(before.freeAgentCandidates, []);
});

test("Free-agent registration survives serialization", u => {
  const result = releasePlayer(releaseUniverse(u));
  const restored = JSON.parse(JSON.stringify(result));

  assert.deepEqual(
    restored.freeAgentCandidates,
    result.freeAgentCandidates
  );

  assert.equal(
    canSignFreeAgent(restored, 1001).eligible,
    true
  );
});

test("Release preserves career rights and cancels pending election", u => {
  const before = releaseUniverse(u);

  before.players[0].assignmentRights = {
    majorLeagueServiceDays: 850,
    previousCareerOutrights: 2,
    priorSeasonSuperTwo: true,
    deferredOutrightElection: {
      dfaRecordId: "previous-dfa",
      teamId: 147,
      assignmentDate: "2026-10-01",
      status: "pending",
    },
  };

  const result = releasePlayer(before);
  const rights = result.players[0].assignmentRights!;

  assert.equal(rights.majorLeagueServiceDays, 850);
  assert.equal(rights.previousCareerOutrights, 2);
  assert.equal(rights.priorSeasonSuperTwo, true);
  assert.equal(rights.deferredOutrightElection!.status, "cancelled");

  assert.equal(
    before.players[0].assignmentRights!
      .deferredOutrightElection!.status,
    "pending"
  );
});

test("Release preserves historical completed elections", u => {
  const before = releaseUniverse(u);

  before.players[0].assignmentRights = {
    majorLeagueServiceDays: 850,
    previousCareerOutrights: 2,
    priorSeasonSuperTwo: false,
    deferredOutrightElection: {
      dfaRecordId: "previous-dfa",
      teamId: 147,
      assignmentDate: "2026-10-01",
      status: "exercised",
    },
  };

  const result = releasePlayer(before);

  assert.deepEqual(
    result.players[0].assignmentRights,
    before.players[0].assignmentRights
  );
});

test("Release preserves unknown career rights", u => {
  const before = releaseUniverse(u);

  before.players[0].assignmentRights = {
    majorLeagueServiceDays: null,
    previousCareerOutrights: null,
    priorSeasonSuperTwo: null,
  };

  const result = releasePlayer(before);

  assert.deepEqual(
    result.players[0].assignmentRights,
    before.players[0].assignmentRights
  );
});

test("Legacy player without assignment rights remains supported", u => {
  const before = releaseUniverse(u);
  delete before.players[0].assignmentRights;

  const result = releasePlayer(before);

  assert.equal(result.players[0].assignmentRights, undefined);
  assert.equal(canSignFreeAgent(result, 1001).eligible, true);
});

test("Complete release and subsequent signing lifecycle", u => {
  const before = releaseUniverse(u);

  before.players[0].assignmentRights = {
    majorLeagueServiceDays: 850,
    previousCareerOutrights: 2,
    priorSeasonSuperTwo: true,
    deferredOutrightElection: {
      dfaRecordId: "previous-dfa",
      teamId: 147,
      assignmentDate: "2026-10-01",
      status: "pending",
    },
  };

  const released = releasePlayer(before, 25);

  assert.equal(canSignFreeAgent(released, 1001).eligible, true);

  const receivingPayroll = released.teams.find(
    team => team.id === 121
  )!.payrollMillions;

  // Accepted offer fixture for testing signing execution.
  const offer = {
    id: "release-resigning-test",
    playerId: 1001,
    teamId: 121,
    years: 2,
    annualSalaryMillions: 3,
    totalValueMillions: 6,
    status: "accepted",
  } as NonNullable<GMUniverse["contractOffers"]>[number];

  const signed = signFreeAgent(
    {
      ...released,
      contractOffers: [offer],
    },
    offer.id
  );

  const player = signed.players.find(
    entry => entry.id === 1001
  )!;

  const formerTeam = signed.teams.find(
    team => team.id === 147
  )!;

  const receivingTeam = signed.teams.find(
    team => team.id === 121
  )!;

  assert.equal(player.organizationId, 121);
  assert.equal(player.rosterStatus, "40-man");
  assert.equal(player.onFortyMan, true);
  assert.equal(player.salaryMillions, 3);
  assert.equal(player.salaryType, "simulated");
  assert.equal(player.contractStatus, "2 years / $6M");

  assert.equal(player.assignmentRights!.majorLeagueServiceDays, 850);
  assert.equal(player.assignmentRights!.previousCareerOutrights, 2);
  assert.equal(
    player.assignmentRights!.deferredOutrightElection!.status,
    "cancelled"
  );

  assert.equal(formerTeam.playerIds.includes(1001), false);
  assert.equal(receivingTeam.playerIds.includes(1001), true);

  assert.equal(
    receivingTeam.payrollMillions,
    receivingPayroll + 3
  );

  assert.equal(
    signed.freeAgentCandidates!.find(
      entry => entry.playerId === 1001
    )!.availability,
    "under-contract"
  );

  assert.equal(canSignFreeAgent(signed, 1001).eligible, false);

  assert.deepEqual(
    signed.retainedSalaryObligations,
    released.retainedSalaryObligations
  );

  assert.equal(
    signed.retainedSalaryObligations![0].teamId,
    147
  );

  assert.equal(
    signed.retainedSalaryObligations![0].totalRetainedSalaryMillions,
    25
  );

  assert.equal(signed.releaseWaiverRecords![0].status, "released");
  assert.equal(signed.dfaRecords![0].status, "released");
  assert.equal(signed.transactions.at(-1)!.type, "signing");

  assert.equal(signed.players.length, before.players.length);
  assert.equal(signed.teams.length, 30);
});

console.log(
  "\nUNCLAIMED RELEASE EXECUTION TESTS: PASS"
);
