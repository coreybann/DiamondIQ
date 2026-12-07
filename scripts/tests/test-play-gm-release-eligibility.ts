import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { evaluateDFAReleaseEligibility } from "../../src/lib/play-gm/evaluateDFAReleaseEligibility";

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

function evaluate(u: GMUniverse, teamId = 147) {
  return evaluateDFAReleaseEligibility(u, teamId, "dfa-1");
}

test("Pending DFA eligible for release consideration", u => {
  assert.equal(evaluate(u).eligible, true);
  assert.equal(evaluate(u).status, "release-waivers-required");
});

test("Release waivers required", u => {
  assert.equal(evaluate(u).requiresReleaseWaivers, true);
});

test("Financial review required", u => {
  assert.equal(evaluate(u).requiresFinancialReview, true);
});

test("Unknown salary requires financial review", u => {
  u.players[0].salaryMillions = null;
  u.dfaRecords![0].salaryMillionsAtDesignation = null;
  assert.equal(evaluate(u).requiresFinancialReview, true);
});

test("Other organization rejected", u => {
  assert.equal(evaluate(u, 121).eligible, false);
});

test("Missing DFA record rejected", u => {
  u.dfaRecords = [];
  assert.equal(evaluate(u).eligible, false);
});

test("Duplicate DFA record rejected", u => {
  u.dfaRecords!.push({...u.dfaRecords![0]});
  assert.equal(evaluate(u).eligible, false);
});

test("Multiple unresolved records rejected", u => {
  u.dfaRecords!.push({...u.dfaRecords![0], id: "dfa-2"});
  assert.equal(evaluate(u).eligible, false);
});

test("Incorrect ownership rejected", u => {
  u.players[0].organizationId = 121;
  assert.equal(evaluate(u).eligible, false);
});

test("Missing organization membership rejected", u => {
  u.teams[0].playerIds = [];
  assert.equal(evaluate(u).eligible, false);
});

test("Active roster player rejected", u => {
  u.players[0].onActiveRoster = true;
  assert.equal(evaluate(u).eligible, false);
});

test("Forty-man roster player rejected", u => {
  u.players[0].onFortyMan = true;
  assert.equal(evaluate(u).eligible, false);
});

test("Active outright waivers protected", u => {
  u.dfaRecords![0].status = "on-waivers";
  assert.equal(evaluate(u).eligible, false);
});

test("Cleared outright waivers permit release consideration", u => {
  const record = u.dfaRecords![0];
  record.status = "cleared-waivers";
  record.waiverStartDate = "2026-11-10";
  record.waiverDeadline = "2026-11-12";
  assert.equal(evaluate(u).eligible, true);
  assert.equal(evaluate(u).requiresReleaseWaivers, true);
});

test("Invalid cleared waiver information rejected", u => {
  u.dfaRecords![0].status = "cleared-waivers";
  assert.equal(evaluate(u).eligible, false);
});

test("Resolved DFA records rejected", u => {
  for (const status of [
    "claimed", "outrighted", "released", "traded",
  ] as const) {
    u.dfaRecords![0].status = status;
    assert.equal(evaluate(u).eligible, false);
  }
});

test("Premature resolution information rejected", u => {
  u.dfaRecords![0].resolvedDate = "2026-11-11";
  assert.equal(evaluate(u).eligible, false);
});

test("Invalid pending waiver information rejected", u => {
  u.dfaRecords![0].waiverStartDate = "2026-11-11";
  assert.equal(evaluate(u).eligible, false);
});

test("DFA deadline requires timing review", u => {
  u.currentDate = "2026-11-17";
  assert.equal(evaluate(u).eligible, false);
  assert.equal(evaluate(u).status, "release-waiver-review-required");
});

test("Expired DFA deadline rejected", u => {
  u.currentDate = "2026-11-18";
  assert.equal(evaluate(u).eligible, false);
});

test("Invalid calendar date rejected", u => {
  u.currentDate = "2026-11-31";
  assert.equal(evaluate(u).eligible, false);
});

test("Date before designation rejected", u => {
  u.currentDate = "2026-11-09";
  assert.equal(evaluate(u).eligible, false);
});

test("Original universe preserved", u => {
  const original = structuredClone(u);
  evaluate(u);
  assert.deepEqual(u, original);
});

console.log("\nDFA RELEASE ELIGIBILITY TESTS: PASS");
