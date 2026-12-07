import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { validateReleaseWaiverClaim } from "../../src/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
import { clearReleaseWaivers } from "../../src/lib/play-gm/clearReleaseWaivers";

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


import {
  runAIReleaseWaiverClaimRound
} from "../../src/lib/play-gm/runAIReleaseWaiverClaimRound";

function market(u: GMUniverse): GMUniverse {
  u.players[0].age = 27;
  u.players[0].position = "SS";
  u.players[0].salaryMillions = 1;
  return placed(u);
}

function round(u: GMUniverse, humanTeamId = 111) {
  return runAIReleaseWaiverClaimRound(u, humanTeamId);
}

test("AI organization claims affordable depth player", u => {
  const result = round(market(u));

  assert.equal(result.summary.claimsSubmitted, 1);
  assert.equal(
    result.universe.releaseWaiverClaims![0].claimingTeamId,
    121
  );
});

test("Human organization never receives automatic claim", u => {
  const result = round(market(u));

  assert.equal(
    result.universe.releaseWaiverClaims!.some(
      claim => claim.claimingTeamId === 111
    ),
    false
  );
});

test("Originating organization cannot claim own player", u => {
  const result = round(market(u));

  assert.equal(
    result.universe.releaseWaiverClaims!.some(
      claim => claim.claimingTeamId === 147
    ),
    false
  );
});

test("AI does not duplicate existing claims", u => {
  const first = round(market(u));
  const second = round(first.universe);

  assert.equal(second.summary.claimsSubmitted, 0);
  assert.equal(second.universe.releaseWaiverClaims!.length, 1);
});

test("Expired waivers receive no AI claims", u => {
  const before = market(u);
  before.currentDate = "2026-11-15";

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("AI can claim on final waiver day", u => {
  const before = market(u);
  before.currentDate = "2026-11-14";

  assert.equal(round(before).summary.claimsSubmitted, 1);
});

test("Unknown salary prevents automatic claim", u => {
  const before = market(u);
  before.players[0].salaryMillions = null;

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("Projected salary prevents automatic claim", u => {
  const before = market(u);
  before.players[0].salaryType = "projected";

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("Expensive player skipped by provisional policy", u => {
  const before = market(u);
  before.players[0].salaryMillions = 15;

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("Unknown team payroll prevents automatic claim", u => {
  const before = market(u);
  before.teams.find(team => team.id === 121)!.payrollKnown = false;

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("Full forty-man roster prevents automatic claim", u => {
  const before = market(u);
  const team = before.teams.find(team => team.id === 121)!;

  for (let i = 0; i < 40; i++) {
    const id = 2000 + i;

    before.players.push({
      ...before.players[0],
      id,
      organizationId: 121,
      rosterStatus: "40-man",
      onFortyMan: true,
      onActiveRoster: false,
    });

    team.playerIds.push(id);
  }

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("Adequate positional depth prevents unnecessary claim", u => {
  const before = market(u);
  const team = before.teams.find(team => team.id === 121)!;

  for (let i = 0; i < 2; i++) {
    const id = 2000 + i;

    before.players.push({
      ...before.players[0],
      id,
      organizationId: 121,
      rosterStatus: "40-man",
      onFortyMan: true,
      onActiveRoster: false,
    });

    team.playerIds.push(id);
  }

  assert.equal(round(before).summary.claimsSubmitted, 0);
});

test("AI claim does not immediately transfer player", u => {
  const result = round(market(u));

  assert.equal(result.universe.players[0].organizationId, 147);
  assert.equal(
    result.universe.releaseWaiverClaims![0].status,
    "pending"
  );
});

test("AI claiming preserves original universe", u => {
  const before = market(u);
  const snapshot = JSON.stringify(before);

  round(before);

  assert.equal(JSON.stringify(before), snapshot);
});

console.log("\nAI RELEASE WAIVER CLAIM TESTS: PASS");
