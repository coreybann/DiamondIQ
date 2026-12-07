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

test("Accepted assignment eligible for acquisition review", u => {
  assert.equal(evaluate(accepted(u)).eligible, true);
});

test("Eligible acquisition identifies player and organizations", u => {
  const before = accepted(u);
  const result = evaluate(before);

  assert.equal(result.playerId, 1001);
  assert.equal(result.originatingTeamId, 147);
  assert.equal(result.acquiringTeamId, 121);
  assert.equal(
    result.winningClaimId,
    before.releaseWaiverClaims![0].id
  );
  assert.equal(result.reason, null);
});

test("Eligible acquisition requires financial review", u => {
  assert.equal(
    evaluate(accepted(u)).requiresFinancialReview,
    true
  );
});

test("Empty receiving forty-man roster correctly counted", u => {
  assert.equal(
    evaluate(accepted(u)).receivingFortyManCount,
    0
  );
});

test("Thirty-nine roster players permit acquisition review", u => {
  const before = fillRoster(accepted(u), 39);
  const result = evaluate(before);

  assert.equal(result.eligible, true);
  assert.equal(result.receivingFortyManCount, 39);
});

test("Full forty-man roster prevents acquisition", u => {
  const before = fillRoster(accepted(u), 40);
  const result = evaluate(before);

  assert.equal(result.eligible, false);
  assert.equal(result.receivingFortyManCount, 40);
  assert.match(result.reason!, /no available forty-man/);
});

test("Overfilled forty-man roster prevents acquisition", u => {
  const before = fillRoster(accepted(u), 41);

  assert.equal(evaluate(before).eligible, false);
  assert.equal(evaluate(before).receivingFortyManCount, 41);
});

test("Minor league players do not consume forty-man capacity", u => {
  const before = fillRoster(accepted(u), 60, false);
  const result = evaluate(before);

  assert.equal(result.eligible, true);
  assert.equal(result.receivingFortyManCount, 0);
});

test("Mixed organization roster correctly counted", u => {
  const before = fillRoster(accepted(u), 39);
  const team = before.teams.find(t => t.id === 121)!;

  before.players.push({
    ...before.players[0],
    id: 9000,
    name: "Minor League Player",
    organizationId: 121,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
  });

  team.playerIds.push(9000);

  const result = evaluate(before);

  assert.equal(result.eligible, true);
  assert.equal(result.receivingFortyManCount, 39);
});

test("Pending player decision prevents acquisition", u => {
  ineligible(ready(u));
});

test("Rejected assignment prevents acquisition", u => {
  ineligible(record(ready(u), "rejected"));
});

test("Unknown release waiver record rejected", u => {
  const result =
    evaluateReleaseWaiverAcquisitionEligibility(
      accepted(u),
      "unknown"
    );

  assert.equal(result.eligible, false);
});

test("Duplicate release waiver record rejected", u => {
  const before = accepted(u);

  before.releaseWaiverRecords!.push({
    ...before.releaseWaiverRecords![0],
  });

  ineligible(before);
});

test("Previously resolved assignment rejected", u => {
  const before = accepted(u);
  before.releaseWaiverRecords![0].status = "claimed";

  ineligible(before);
});

test("Missing acceptance date rejected", u => {
  const before = accepted(u);
  before.releaseWaiverRecords![0].playerDecisionDate = null;

  ineligible(before);
});

test("Existing resolution date rejected", u => {
  const before = accepted(u);

  before.releaseWaiverRecords![0].resolvedDate =
    "2026-11-15";

  ineligible(before);
});

test("Acceptance on waiver deadline rejected", u => {
  const before = accepted(u);

  before.releaseWaiverRecords![0].playerDecisionDate =
    "2026-11-14";

  ineligible(before);
});

test("Future acceptance date rejected", u => {
  const before = accepted(u);

  before.releaseWaiverRecords![0].playerDecisionDate =
    "2026-11-16";

  ineligible(before);
});

test("Invalid acceptance date rejected", u => {
  const before = accepted(u);

  before.releaseWaiverRecords![0].playerDecisionDate =
    "2026-11-31";

  ineligible(before);
});

test("Delayed acquisition review preserves valid acceptance", u => {
  const before = accepted(u);
  before.currentDate = "2026-11-16";

  assert.equal(evaluate(before).eligible, true);
});

test("Missing selected claim prevents acquisition", u => {
  const before = accepted(u);
  before.releaseWaiverClaims = [];

  ineligible(before);
});

test("Inconsistent selected claim prevents acquisition", u => {
  const before = accepted(u);
  before.releaseWaiverClaims![0].claimingTeamId = 111;

  ineligible(before);
});

test("Missing linked DFA record prevents acquisition", u => {
  const before = accepted(u);
  before.dfaRecords = [];

  ineligible(before);
});

test("Incorrect player ownership prevents acquisition", u => {
  const before = accepted(u);
  before.players[0].organizationId = 121;

  ineligible(before);
});

test("Duplicate originating roster membership rejected", u => {
  const before = accepted(u);
  before.teams[0].playerIds.push(1001);

  ineligible(before);
});

test("Player membership in another organization rejected", u => {
  const before = accepted(u);
  before.teams[2].playerIds.push(1001);

  ineligible(before);
});

test("Duplicate receiving roster membership rejected", u => {
  const before = fillRoster(accepted(u), 1);
  before.teams[1].playerIds.push(2000);

  ineligible(before);
});

test("Missing receiving roster membership rejected", u => {
  const before = fillRoster(accepted(u), 1);
  before.teams[1].playerIds = [];

  ineligible(before);
});

test("Unknown receiving roster player rejected", u => {
  const before = accepted(u);
  before.teams[1].playerIds.push(9999);

  ineligible(before);
});

test("Incorrect receiving player ownership rejected", u => {
  const before = fillRoster(accepted(u), 1);

  before.players.find(p => p.id === 2000)!
    .organizationId = 111;

  ineligible(before);
});

test("Duplicate receiving player identifier rejected", u => {
  const before = fillRoster(accepted(u), 1);

  before.players.push({
    ...before.players.find(p => p.id === 2000)!,
  });

  ineligible(before);
});

test("Unknown salary still requires financial review", u => {
  u.players[0].salaryMillions = null;
  u.teams[0].payrollKnown = false;

  const result = evaluate(accepted(u));

  assert.equal(result.eligible, true);
  assert.equal(result.requiresFinancialReview, true);
});

test("Original universe preserved after eligible evaluation", u => {
  const before = fillRoster(accepted(u), 39);
  const original = structuredClone(before);

  evaluate(before);

  assert.deepEqual(before, original);
});

test("Original universe preserved after blocked evaluation", u => {
  const before = fillRoster(accepted(u), 40);
  const original = structuredClone(before);

  ineligible(before);

  assert.deepEqual(before, original);
});

console.log(
  "\nRELEASE WAIVER ACQUISITION ELIGIBILITY TESTS: PASS"
);
