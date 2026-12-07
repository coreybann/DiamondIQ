import type {
  AIOutrightDecisionContext,
} from "../../src/lib/play-gm/evaluateAIOutrightPlayerDecision";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  runLeagueDeferredElectionRound as productionRunLeagueDeferredElectionRound,
} from "../../src/lib/play-gm/runLeagueDeferredElectionRound";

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

const provider = () => calendar;

const league = structuredClone(assigned);

const secondPlayer = structuredClone(
  league.players[0]
);

secondPlayer.id = 200;
secondPlayer.name = "Second Organization Player";
secondPlayer.organizationId = 111;

secondPlayer.assignmentRights!
  .deferredOutrightElection!.teamId = 111;

secondPlayer.assignmentRights!
  .deferredOutrightElection!.dfaRecordId = "dfa-2";

league.players.push(secondPlayer);

league.teams.push({
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
  playerIds: [200],
  payrollMillions: 100,
  payrollKnown: true,
});

league.dfaRecords!.push({
  ...structuredClone(league.dfaRecords![0]),
  id: "dfa-2",
  playerId: 200,
  teamId: 111,
});

league.currentDate = "2027-10-10";

const before = structuredClone(league);

const open = runLeagueDeferredElectionRound(
  league,
  provider
);

assert.equal(open.summary.evaluated, 2);
assert.equal(open.summary.eligible, 2);
pass("Pending elections evaluated across organizations");

assert.equal(open.summary.updated, 0);
assert.equal(open.universe, league);
pass("Eligible rights preserved without automatic election");

assert.deepEqual(
  open.results.map(result => result.teamId),
  [111, 147]
);
pass("Deterministic league processing order");

const waiting = runLeagueDeferredElectionRound(
  { ...league, currentDate: "2027-07-01" },
  provider
);

assert.equal(waiting.summary.waiting, 2);
assert.equal(waiting.summary.eligible, 0);
pass("In-season elections remain pending");

const expired = runLeagueDeferredElectionRound(
  { ...league, currentDate: "2027-10-16" },
  provider
);

assert.equal(expired.summary.expired, 2);
assert.equal(expired.summary.updated, 2);
pass("Expired elections resolved across organizations");

assert.equal(
  expired.universe.players.filter(player =>
    player.assignmentRights
      ?.deferredOutrightElection?.status === "expired"
  ).length,
  2
);
pass("All expired player records updated");

const repeated = runLeagueDeferredElectionRound(
  expired.universe,
  provider
);

assert.equal(repeated.summary.evaluated, 0);
assert.equal(repeated.summary.updated, 0);
pass("Previously resolved elections excluded");

const missing = runLeagueDeferredElectionRound(
  league,
  (_, id) => id === 200 ? null : calendar
);

assert.equal(missing.summary.requiresReview, 1);
assert.equal(missing.summary.eligible, 1);
pass("Missing individual calendars isolated");

const changed = structuredClone(league);

changed.players.find(player => player.id === 200)!
  .onFortyMan = true;

const review = runLeagueDeferredElectionRound(
  changed,
  provider
);

assert.equal(review.summary.requiresReview, 1);
assert.equal(review.summary.eligible, 1);
pass("Roster changes isolated for review");

const invalid = structuredClone(league);

invalid.dfaRecords = invalid.dfaRecords!.filter(
  record => record.id !== "dfa-2"
);

const errors = runLeagueDeferredElectionRound(
  invalid,
  provider
);

assert.equal(errors.summary.executionErrors, 1);
assert.equal(errors.summary.eligible, 1);
pass("Invalid records do not interrupt league processing");

const sequential = runLeagueDeferredElectionRound(
  { ...league, currentDate: "2027-10-16" },
  (current, id) => {
    if (id === 100) {
      assert.equal(
        current.players.find(
          player => player.id === 200
        )?.assignmentRights
          ?.deferredOutrightElection?.status,
        "expired"
      );
    }

    return calendar;
  }
);

assert.equal(sequential.summary.expired, 2);
assert.equal(sequential.summary.executionErrors, 0);
pass("Each evaluation receives updated league state");

const duplicate = structuredClone(league);

duplicate.players.push(
  structuredClone(duplicate.players[0])
);

assert.throws(
  () => runLeagueDeferredElectionRound(
    duplicate,
    provider
  ),
  /Duplicate league player ID/
);
pass("Duplicate league players rejected");

assert.deepEqual(
  expired.universe.teams,
  league.teams
);
pass("Organization ownership and payroll preserved");

assert.deepEqual(
  expired.universe.transactions,
  league.transactions
);

assert.deepEqual(
  expired.universe.dfaRecords,
  league.dfaRecords
);
pass("Transaction history preserved");

assert.deepEqual(league, before);
pass("Original league universe preserved");


const decisionContext: AIOutrightDecisionContext = {
  projectedWar: 1.5,
  marketAnnualSalaryMillions: 5,
  mlbReturnProbability: 0.2,
  guaranteedSalaryAtRiskMillions: 0,
};

const automatic = runLeagueDeferredElectionRound(
  league,
  provider,
  () => decisionContext
);

assert.equal(automatic.summary.electedFreeAgency, 2);
assert.equal(automatic.summary.updated, 2);
assert.equal(automatic.summary.executionErrors, 0);
pass("AI elections executed across organizations");

assert.equal(
  automatic.universe.players.filter(
    player => player.rosterStatus === "free-agent"
  ).length,
  2
);
pass("All electing players enter free agency");

assert.equal(
  automatic.universe.retainedSalaryObligations!.length,
  2
);
pass("Separate salary obligations created for each election");

assert.equal(
  automatic.universe.transactions.length,
  league.transactions.length + 2
);
pass("League election transactions recorded");

for (const team of league.teams) {
  assert.equal(
    automatic.universe.teams.find(
      entry => entry.id === team.id
    )!.payrollMillions,
    team.payrollMillions
  );
}
pass("Unresolved league payroll balances preserved");

const mixed = runLeagueDeferredElectionRound(
  league,
  provider,
  (_, id) => ({
    ...decisionContext,
    mlbReturnProbability: id === 200 ? 0.9 : 0.2,
  })
);

assert.equal(mixed.summary.electedFreeAgency, 1);
assert.equal(mixed.summary.remained, 1);
assert.equal(mixed.summary.updated, 1);
pass("Individual player decisions respected");

assert.equal(
  mixed.universe.players.find(
    player => player.id === 200
  )!.assignmentRights!
    .deferredOutrightElection!.status,
  "pending"
);
pass("Remaining players retain election rights");

const missingContext = runLeagueDeferredElectionRound(
  league,
  provider,
  (_, id) => id === 200 ? null : decisionContext
);

assert.equal(missingContext.summary.requiresReview, 1);
assert.equal(missingContext.summary.electedFreeAgency, 1);
pass("Missing player decision context isolated");

const incompleteContext = runLeagueDeferredElectionRound(
  league,
  provider,
  () => ({
    ...decisionContext,
    guaranteedSalaryAtRiskMillions: null,
  })
);

assert.equal(incompleteContext.summary.requiresReview, 2);
assert.equal(incompleteContext.summary.updated, 0);
assert.equal(incompleteContext.universe, league);
pass("Unknown financial exposure prevents automatic elections");

const invalidContext = runLeagueDeferredElectionRound(
  league,
  provider,
  (_, id) => ({
    ...decisionContext,
    mlbReturnProbability: id === 200 ? 2 : 0.2,
  })
);

assert.equal(invalidContext.summary.executionErrors, 1);
assert.equal(invalidContext.summary.electedFreeAgency, 1);
pass("Invalid AI decisions do not interrupt league processing");

const sequentialDecisions = runLeagueDeferredElectionRound(
  league,
  provider,
  (current, id) => {
    if (id === 100) {
      assert.equal(
        current.players.find(
          player => player.id === 200
        )!.rosterStatus,
        "free-agent"
      );
    }

    return decisionContext;
  }
);

assert.equal(
  sequentialDecisions.summary.electedFreeAgency,
  2
);
assert.equal(
  sequentialDecisions.summary.executionErrors,
  0
);
pass("AI decisions receive updated league state");

const repeatedAI = runLeagueDeferredElectionRound(
  automatic.universe,
  provider,
  () => decisionContext
);

assert.equal(repeatedAI.summary.evaluated, 0);
assert.equal(repeatedAI.summary.updated, 0);
pass("Repeated league rounds prevent duplicate elections");

let contextCalls = 0;

const countContext = () => {
  contextCalls++;
  return decisionContext;
};

const earlyAI = runLeagueDeferredElectionRound(
  { ...league, currentDate: "2027-07-01" },
  provider,
  countContext
);

assert.equal(earlyAI.summary.waiting, 2);
assert.equal(contextCalls, 0);
pass("In-season players do not evaluate free agency prematurely");

const expiredAI = runLeagueDeferredElectionRound(
  { ...league, currentDate: "2027-10-16" },
  provider,
  countContext
);

assert.equal(expiredAI.summary.expired, 2);
assert.equal(expiredAI.summary.electedFreeAgency, 0);
assert.equal(contextCalls, 0);
pass("Expiration takes precedence over AI decisions");

assert.deepEqual(
  automatic.universe.dfaRecords,
  league.dfaRecords
);
pass("Original outright transaction history preserved");

assert.deepEqual(league, before);
pass("Original league preserved throughout AI execution");

console.log(
  "\nLEAGUE DEFERRED ELECTION TESTS: PASS"
);


function runLeagueDeferredElectionRound(
  ...args: Parameters<typeof productionRunLeagueDeferredElectionRound>
) {
  const universe = args[0];

  const confirmations = new Map(
    universe.players.map(player => [
      player.id,
      {
        forfeitsTerminationPay: false,
        writtenAssociationConfirmation: false,
      },
    ])
  );

  args[3] = confirmations;

  return productionRunLeagueDeferredElectionRound(...args);
}
