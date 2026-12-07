import {
  runDailyDFAResolution,
} from "../../src/lib/play-gm/runDailyDFAResolution";

import {
  runDailyOutrightResolution,
} from "../../src/lib/play-gm/runDailyOutrightResolution";

import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import type {
  GMOutrightContractProtection,
} from "../../src/lib/play-gm/evaluateOutrightSalaryExposure";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedOutrightResolutionRound";

function fixture(): GMUniverse {
  return {
    schemaVersion: 1,
    initializedAt: "2026-11-14",
    currentDate: "2026-11-18",
    season: 2027,

    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 120,
      payrollKnown: true,
    }],

    players: [{
      id: 100,
      name: "Test Player",
      age: 25,
      position: "SS",
      bats: "R",
      throws: "R",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 1.5,
      salaryType: "listed",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
      assignmentRights: {
        majorLeagueServiceDays: 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    }],

    transactions: [],

    dfaRecords: [{
      id: "dfa-1",
      playerId: 100,
      teamId: 147,
      designationDate: "2026-11-14",
      resolutionDeadline: "2026-11-21",
      status: "cleared-waivers",
      waiverStartDate: "2026-11-15",
      waiverDeadline: "2026-11-17",
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 1.5,
    }],

    waiverClaims: [],
  };
}


function pass(label: string) {
  console.log(`${label}: PASS`);
}


const universe = fixture();

universe.teams.push({
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
  playerIds: [200],
  payrollMillions: 150,
  payrollKnown: true,
});

universe.players.push({
  ...structuredClone(universe.players[0]),
  id: 200,
  name: "AI Test Player",
  organizationId: 111,
});

universe.players[1]
  .assignmentRights!.majorLeagueServiceDays = 860;

universe.dfaRecords!.push({
  ...structuredClone(universe.dfaRecords![0]),
  id: "dfa-2",
  playerId: 200,
  teamId: 111,
});

// Provide realistic positional competition for the AI player.
for (let i = 0; i < 4; i++) {
  const id = 300 + i;

  universe.players.push({
    ...structuredClone(universe.players[1]),
    id,
    name: `Boston Depth Player ${i + 1}`,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  universe.teams.find(
    team => team.id === 111
  )!.playerIds.push(id);
}

const before = structuredClone(universe);

const projections = new Map<number, PlayerWarProjection>([
  [200, {
    playerId: 200,
    projectedWar: 1.5,
    season: 2027,
  }],
]);

const historical = new Map([[200, 3]]);

const baseValuation = evaluateFreeAgentValue(
  {
    playerId: 200,
    age: 25,
    position: "SS",
    war2025_2026: 3,
  },
  projections
);

const valuations = [{
  ...baseValuation,
  marketContract: {
    ...baseValuation.marketContract,
    years: 3,
    aavMillions: 8,
  },
}];

const protections =
  new Map<number, GMOutrightContractProtection>([
    [200, {
      remainingGuaranteedSalaryMillions: 12,
      guaranteedSalaryProtectedOnElectionMillions: 12,
    }],
  ]);

const payrollInclusion = new Map([[200, 1.5]]);



const pending = structuredClone(universe);

for (const record of pending.dfaRecords!) {
  record.status = "on-waivers";
}

const pendingBefore = structuredClone(pending);

function run(input: GMUniverse) {
  return runDailyDFAResolution(
    input,
    147,
    "2027-04-01",
    ["2026-03-25", "2027-04-01"],
    valuations,
    projections,
    historical,
    protections,
    payrollInclusion
  );
}

const daily = run(pending);

assert.equal(daily.summary.waiverRecordsEvaluated, 2);
assert.equal(daily.summary.waiversCleared, 2);
pass("Both outstanding waivers automatically cleared");

assert.equal(daily.summary.outrightTransactionsExecuted, 1);
assert.equal(daily.outrightRound.summary.electedFreeAgency, 1);
pass("Newly cleared AI player resolved on same day");

assert.equal(daily.humanDecisionsBefore.summary.total, 0);
assert.equal(daily.humanDecisionsAfter.summary.total, 1);
pass("New human GM decision automatically identified");

assert.equal(daily.summary.newHumanDecisions, 1);
assert.equal(daily.newlyAvailableHumanDecisions[0].playerId, 100);
pass("New human decision notification correctly generated");

assert.deepEqual(
  [...daily.newlyClearedRecordIds].sort(),
  ["dfa-1", "dfa-2"]
);
pass("Newly cleared records accurately tracked");

assert.equal(
  daily.universe.dfaRecords!.find(r => r.id === "dfa-1")!.status,
  "cleared-waivers"
);
pass("Human DFA record awaits user action");

assert.equal(
  daily.universe.players.find(p => p.id === 200)!.organizationId,
  null
);
pass("AI player successfully enters free agency");

assert.equal(daily.summary.transactionsCreated, 3);
pass("Both clearance transactions and AI election recorded");

assert.equal(daily.summary.executionErrors, 0);
assert.equal(daily.requiresAIReview, false);
pass("Successful daily processing requires no review");

assert.equal(daily.canAdvanceToNextDay, true);
pass("Future human deadline permits advancement");

assert.equal(daily.universe.currentDate, pending.currentDate);
pass("Daily pipeline preserves simulation date");

const deadline = run({
  ...pending,
  currentDate: "2026-11-21",
});

assert.equal(deadline.requiresHumanAttention, true);
assert.equal(deadline.canAdvanceToNextDay, false);
assert.equal(deadline.summary.newHumanDecisions, 1);
pass("Newly cleared human deadline blocks advancement");

const open = structuredClone(pending);

for (const record of open.dfaRecords!) {
  record.waiverDeadline = "2026-11-19";
}

const waiting = run(open);

assert.equal(waiting.summary.waiversCleared, 0);
assert.equal(waiting.summary.outrightTransactionsExecuted, 0);
assert.equal(waiting.summary.newHumanDecisions, 0);
pass("Open waiver periods prevent premature outright processing");

const repeated = run(daily.universe);

assert.equal(repeated.summary.transactionsCreated, 0);
assert.equal(repeated.summary.newHumanDecisions, 0);
assert.deepEqual(repeated.universe, daily.universe);
pass("Repeated processing prevents duplicate transactions and notifications");

assert.deepEqual(pending, pendingBefore);
assert.deepEqual(universe, before);
pass("Original universes preserved");

console.log("\nDAILY DFA RESOLUTION TESTS: PASS");


function completeLeague(input: GMUniverse): GMUniverse {
  const result = structuredClone(input);

  for (const id of [
    108, 109, 110, 111, 112, 113,
    114, 115, 116, 117, 118, 119,
    120, 121, 133, 134, 135, 136,
    137, 138, 139, 140, 141, 142,
    143, 144, 145, 146, 147, 158
  ]) {
    if (result.teams.some(team => team.id === id)) continue;

    result.teams.push({
      id,
      name: `Test Organization ${id}`,
      abbreviation: `T${id}`,
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    });
  }

  return result;
}

const releaseInput = completeLeague(universe);

const releaseSnapshot = structuredClone(releaseInput);

const releaseValuations = valuations.map(entry => ({
  ...entry,
  projectedWar: -0.5,
}));

const releaseProjections = new Map(projections);

releaseProjections.set(200, {
  playerId: 200,
  projectedWar: -0.5,
  season: 2027,
});

function runRelease(input: GMUniverse) {
  return runDailyDFAResolution(
    input,
    147,
    "2027-04-01",
    ["2026-03-25", "2027-04-01"],
    releaseValuations,
    releaseProjections,
    historical,
    protections,
    payrollInclusion
  );
}

const releasePlacement = runRelease(releaseInput);

const placedRelease =
  releasePlacement.universe.releaseWaiverRecords!.find(
    record => record.playerId === 200
  )!;

assert.ok(placedRelease);
assert.equal(placedRelease.status, "on-release-waivers");

assert.equal(
  releasePlacement.universe.dfaRecords!.find(
    record => record.id === "dfa-2"
  )!.status,
  "on-release-waivers"
);

assert.equal(
  releasePlacement.universe.players.find(
    player => player.id === 200
  )!.organizationId,
  111
);

pass("AI release decision precedes outright assignment");

assert.deepEqual(releaseInput, releaseSnapshot);
pass("AI release processing preserves original universe");


import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { submitReleaseWaiverClaim } from "../../src/lib/play-gm/submitReleaseWaiverClaim";
import { validateUniverseRosters } from "../../src/lib/play-gm/validateUniverseRosters";

const claimInput = completeLeague(fixture());

claimInput.dfaRecords![0].resolutionDeadline = "2026-11-25";

let claimUniverse = placeDFAPlayerOnReleaseWaivers(
  claimInput,
  147,
  "dfa-1",
  "2026-11-20"
);

const releaseId = claimUniverse.releaseWaiverRecords![0].id;

claimUniverse = submitReleaseWaiverClaim(
  claimUniverse,
  releaseId,
  121
);

claimUniverse = {
  ...claimUniverse,
  currentDate: "2026-11-21",
};

const claimSnapshot = structuredClone(claimUniverse);

const completed = run(claimUniverse);

assert.equal(completed.releaseRound.summary.acquired, 1);
assert.equal(
  completed.releaseRound.summary.acquisitionsPendingFinancials,
  1
);
assert.equal(
  completed.releaseRound.summary.awaitingPlayerDecision,
  0
);

const acquiredPlayer = completed.universe.players.find(
  player => player.id === 100
)!;

assert.equal(acquiredPlayer.organizationId, 121);
assert.equal(acquiredPlayer.onFortyMan, true);
assert.equal(acquiredPlayer.onActiveRoster, false);
assert.equal(acquiredPlayer.salaryMillions, 1.5);
assert.equal(acquiredPlayer.contractStatus, "Under contract");

pass("Winning release claim completes within one daily cycle");

assert.equal(
  completed.universe.releaseWaiverRecords![0]
    .financialReconciliationPending,
  true
);

assert.equal(
  completed.universe.teams.find(team => team.id === 147)!
    .payrollKnown,
  false
);

assert.equal(
  completed.universe.teams.find(team => team.id === 121)!
    .payrollKnown,
  false
);

pass("Acquisition preserves contract and unresolved financials");

validateUniverseRosters(
  completed.universe.teams,
  completed.universe.players
);

assert.equal(completed.requiresAIReview, false);
assert.equal(completed.canAdvanceToNextDay, true);

pass("Completed release acquisition permits calendar advancement");

const repeatedClaim = run(completed.universe);

assert.equal(repeatedClaim.summary.transactionsCreated, 0);
assert.deepEqual(repeatedClaim.universe, completed.universe);
assert.deepEqual(claimUniverse, claimSnapshot);

pass("Completed acquisition cannot execute twice");

console.log("\\nEND-TO-END WAIVER INTEGRATION TESTS: PASS");


// Regression: January 5 AI assignment-rights softlock.
const softlock = completeLeague(universe);

softlock.currentDate = "2027-01-05";

for (const record of softlock.dfaRecords!) {
  record.designationDate = "2027-01-01";
  record.resolutionDeadline = "2027-01-08";
  record.waiverStartDate = "2027-01-01";
  record.waiverDeadline = "2027-01-05";
  record.status = "cleared-waivers";
}

const blockedPlayer = softlock.players.find(
  player => player.id === 200
)!;

blockedPlayer.assignmentRights = {
  majorLeagueServiceDays: 298,
  previousCareerOutrights: null,
  priorSeasonSuperTwo: null,
};

blockedPlayer.salaryMillions = 12;

softlock.dfaRecords!.find(
  record => record.id === "dfa-2"
)!.salaryMillionsAtDesignation = 12;

const softlockSnapshot = structuredClone(softlock);

const recovered = run(softlock);

assert.equal(recovered.aiReleaseDecisionRound.summary.placed, 1);
assert.equal(recovered.summary.executionErrors, 0);
assert.equal(recovered.requiresAIReview, false);
assert.equal(recovered.canAdvanceToNextDay, true);

pass("Unknown AI assignment rights no longer block advancement");

assert.equal(
  recovered.universe.dfaRecords!.find(
    record => record.id === "dfa-2"
  )!.status,
  "on-release-waivers"
);

assert.equal(
  recovered.universe.dfaRecords!.find(
    record => record.id === "dfa-1"
  )!.status,
  "cleared-waivers"
);

pass("AI fallback preserves human GM control");

const recoveredPlayer = recovered.universe.players.find(
  player => player.id === 200
)!;

assert.deepEqual(
  recoveredPlayer.assignmentRights,
  blockedPlayer.assignmentRights
);

assert.equal(recoveredPlayer.salaryMillions, 12);
assert.equal(recoveredPlayer.organizationId, 111);

pass("AI fallback preserves assignment rights and salary");

validateUniverseRosters(
  recovered.universe.teams,
  recovered.universe.players
);

assert.deepEqual(softlock, softlockSnapshot);

const nextDay = run({
  ...recovered.universe,
  currentDate: "2027-01-06",
});

assert.equal(nextDay.requiresAIReview, false);
assert.equal(nextDay.canAdvanceToNextDay, true);
assert.equal(nextDay.aiReleaseDecisionRound.summary.placed, 0);

pass("Following day advances without duplicate release placement");

console.log("AI SOFTLOCK RECOVERY TESTS: PASS");
