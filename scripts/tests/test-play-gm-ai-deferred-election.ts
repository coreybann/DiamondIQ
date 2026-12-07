import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  evaluateAIDeferredElectionDecision,
} from "../../src/lib/play-gm/evaluateAIDeferredElectionDecision";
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

function evaluate(
  overrides: Partial<AIOutrightDecisionContext> = {},
  current: GMUniverse = eligible
) {
  return evaluateAIDeferredElectionDecision(
    current,
    playerId,
    calendar,
    { ...context, ...overrides }
  );
}

const election = evaluate();

assert.equal(election.decision, "elect-free-agency");
assert.equal(election.status, "evaluated");
pass("Strong external market encourages free agency");

assert.equal(election.netMarketOpportunityMillions, 5);
pass("Net market opportunity calculated");

assert.equal(
  evaluate({
    mlbReturnProbability: 0.9,
  }).decision,
  "remain-with-organization"
);
pass("Strong MLB return opportunity encourages remaining");

assert.equal(
  evaluate({
    guaranteedSalaryAtRiskMillions: 4.5,
  }).decision,
  "remain-with-organization"
);
pass("Guaranteed salary exposure influences decisions");

assert.equal(
  evaluate({
    projectedWar: 0.1,
  }).decision,
  "remain-with-organization"
);
pass("Limited projected performance discourages election");

assert.equal(
  evaluate({
    marketAnnualSalaryMillions: 0.5,
  }).decision,
  "remain-with-organization"
);
pass("Weak external market discourages election");

assert.equal(
  evaluate({
    projectedWar: -0.5,
  }).decision,
  "remain-with-organization"
);
pass("Negative projected WAR supported");

for (const field of [
  "projectedWar",
  "marketAnnualSalaryMillions",
  "mlbReturnProbability",
  "guaranteedSalaryAtRiskMillions",
] as const) {
  const result = evaluate({ [field]: null });

  assert.equal(result.status, "requires-review");
  assert.equal(result.decision, null);
}
pass("Missing financial or performance information protected");

assert.equal(
  evaluate({
    marketAnnualSalaryMillions: 0,
    guaranteedSalaryAtRiskMillions: 0,
  }).decision,
  "remain-with-organization"
);
pass("Confirmed zero market and salary exposure supported");

for (const currentDate of [
  "2027-07-01",
  "2027-10-16",
]) {
  const result = evaluate(
    {},
    { ...eligible, currentDate }
  );

  assert.equal(result.status, "unavailable");
  assert.equal(result.decision, null);
}
pass("Decisions outside election window prevented");

const promoted = structuredClone(eligible);

promoted.players[0].onFortyMan = true;
promoted.players[0].rosterStatus = "40-man";

assert.equal(
  evaluate({}, promoted).status,
  "unavailable"
);
pass("Players returned to MLB roster protected");

for (const overrides of [
  { projectedWar: NaN },
  { marketAnnualSalaryMillions: -1 },
  { guaranteedSalaryAtRiskMillions: -1 },
  { mlbReturnProbability: -0.1 },
  { mlbReturnProbability: 1.1 },
  { marketAnnualSalaryMillions: Infinity },
]) {
  assert.throws(
    () => evaluate(overrides),
    /Invalid deferred election context/
  );
}
pass("Invalid decision inputs rejected");

assert.equal(
  evaluate({
    projectedWar: 0.5,
    marketAnnualSalaryMillions: 0.8,
    mlbReturnProbability: 0.64,
  }).decision,
  "elect-free-agency"
);
pass("Minimum election thresholds supported");

assert.equal(
  evaluate({
    mlbReturnProbability: 0.65,
  }).decision,
  "remain-with-organization"
);
pass("MLB return probability boundary enforced");

assert.deepEqual(eligible, before);
assert.deepEqual(context, contextBefore);
pass("Original universe and decision context preserved");

console.log(
  "\nAI DEFERRED ELECTION DECISION TESTS: PASS"
);
