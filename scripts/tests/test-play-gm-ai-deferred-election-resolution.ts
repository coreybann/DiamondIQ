import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  resolveAIDeferredElectionDecision as productionResolveAIDeferredElectionDecision,
} from "../../src/lib/play-gm/resolveAIDeferredElectionDecision";
import {
  canSignFreeAgent,
} from "../../src/lib/play-gm/canSignFreeAgent";
import type {
  AIOutrightDecisionContext,
} from "../../src/lib/play-gm/evaluateAIOutrightPlayerDecision";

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

const playerId = universe.players[0].id;
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const assigned = outrightPlayerAssignment(
  universe,
  teamId,
  recordId,
  {
    playerId,
    dfaRecordId: recordId,
    decision: "accept-assignment",
    decisionDate: universe.currentDate,
    writtenConsent: false,
  }
);


const calendar = {
  season: 2027,
  seasonEndDate: "2027-10-03",
};

const eligible: GMUniverse = {
  ...assigned,
  currentDate: "2027-10-10",
};

const context: AIOutrightDecisionContext = {
  projectedWar: 1.5,
  marketAnnualSalaryMillions: 5,
  mlbReturnProbability: 0.2,
  guaranteedSalaryAtRiskMillions: 0,
};


const before = structuredClone(eligible);
const contextBefore = structuredClone(context);

function resolve(
  overrides: Partial<AIOutrightDecisionContext> = {},
  current: GMUniverse = eligible
) {
  return resolveAIDeferredElectionDecision(
    current,
    playerId,
    calendar,
    { ...context, ...overrides }
  );
}

const elected = resolve();

assert.equal(elected.status, "elected-free-agency");
assert.equal(elected.executed, true);
pass("AI deferred election successfully executed");

assert.equal(
  elected.universe.players[0].organizationId,
  null
);
assert.equal(
  elected.universe.players[0].rosterStatus,
  "free-agent"
);
pass("AI election establishes free-agent status");

assert.equal(
  canSignFreeAgent(elected.universe, playerId).eligible,
  true
);
pass("AI player enters available free-agent market");

assert.equal(
  elected.universe.players[0]
    .assignmentRights!
    .deferredOutrightElection!.status,
  "exercised"
);
pass("AI election rights marked exercised");

assert.equal(
  elected.universe.retainedSalaryObligations!.length,
  1
);
assert.equal(
  elected.universe.retainedSalaryObligations![0]
    .retainedSalaryMillions,
  null
);
pass("AI election preserves unresolved salary obligations");

assert.equal(
  elected.universe.teams[0].payrollMillions,
  eligible.teams[0].payrollMillions
);
pass("AI election prevents premature payroll adjustments");

assert.equal(
  elected.universe.transactions.length,
  eligible.transactions.length + 1
);
pass("AI election transaction recorded");

const remained = resolve({
  mlbReturnProbability: 0.9,
});

assert.equal(remained.status, "remained");
assert.equal(remained.executed, false);
assert.equal(remained.universe, eligible);
pass("Players choosing to remain retain existing contracts");

assert.equal(
  remained.universe.players[0]
    .assignmentRights!
    .deferredOutrightElection!.status,
  "pending"
);
pass("Remaining players retain pending election rights");

const financial = resolve({
  guaranteedSalaryAtRiskMillions: 4.5,
});

assert.equal(financial.status, "remained");
assert.equal(financial.executed, false);
pass("Financial exposure prevents unfavorable elections");

const review = resolve({
  guaranteedSalaryAtRiskMillions: null,
});

assert.equal(review.status, "requires-review");
assert.equal(review.executed, false);
assert.equal(review.universe, eligible);
pass("Incomplete financial context prevents execution");

for (const currentDate of [
  "2027-07-01",
  "2027-10-16",
]) {
  const unavailable = resolve(
    {},
    { ...eligible, currentDate }
  );

  assert.equal(unavailable.status, "unavailable");
  assert.equal(unavailable.executed, false);
}
pass("Unavailable election windows prevent execution");

const repeated = resolve({}, elected.universe);

assert.equal(repeated.executed, false);
assert.equal(repeated.status, "unavailable");
assert.equal(repeated.universe, elected.universe);
pass("Duplicate AI election execution prevented");

const promoted = structuredClone(eligible);

promoted.players[0].onFortyMan = true;
promoted.players[0].rosterStatus = "40-man";

assert.equal(
  resolve({}, promoted).executed,
  false
);
pass("Changed roster status prevents AI election");

assert.throws(
  () => resolve({
    mlbReturnProbability: 1.5,
  }),
  /Invalid deferred election context/
);
pass("Invalid decision inputs prevent transactions");

assert.deepEqual(
  elected.universe.dfaRecords,
  eligible.dfaRecords
);
pass("Original outright transaction history preserved");

assert.deepEqual(eligible, before);
assert.deepEqual(context, contextBefore);
pass("Original universe and decision context preserved");

console.log(
  "\nAI DEFERRED ELECTION RESOLUTION TESTS: PASS"
);


function resolveAIDeferredElectionDecision(
  ...args: Parameters<typeof productionResolveAIDeferredElectionDecision>
) {
  args[4] = {
    forfeitsTerminationPay: false,
    writtenAssociationConfirmation: false,
  };

  return productionResolveAIDeferredElectionDecision(...args);
}
