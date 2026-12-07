import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  runLeagueOutrightResolutionRound,
} from "../../src/lib/play-gm/runLeagueOutrightResolutionRound";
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


const market: AIOutrightDecisionContext = {
  projectedWar: 1.5,
  marketAnnualSalaryMillions: 4,
  mlbReturnProbability: 0.3,
  guaranteedSalaryAtRiskMillions: 0,
};

function league(): GMUniverse {
  const universe = fixture();

  const originalPlayer = universe.players[0];
  const originalRecord = universe.dfaRecords![0];

  universe.teams.push({
    id: 111,
    name: "Boston Red Sox",
    abbreviation: "BOS",
    playerIds: [200, 300, 400, 500],
    payrollMillions: 100,
    payrollKnown: true,
  });

  for (const id of [200, 300, 400, 500]) {
    universe.players.push({
      ...structuredClone(originalPlayer),
      id,
      name: `Player ${id}`,
      organizationId: 111,
      assignmentRights: {
        majorLeagueServiceDays:
          id === 200 ? 516 :
          id === 300 ? 860 :
          id === 400 ? null : 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    });

    universe.dfaRecords!.push({
      ...structuredClone(originalRecord),
      id: `dfa-${id}`,
      playerId: id,
      teamId: 111,
      resolutionDeadline:
        id === 200 ? "2026-11-19" :
        id === 500 ? "2026-11-17" :
        "2026-11-21",
    });
  }

  return universe;
}

function provider(
  universe: GMUniverse,
  playerId: number
): AIOutrightDecisionContext {
  if (playerId === 300) {
    return {
      ...market,
      marketAnnualSalaryMillions: 0.5,
      mlbReturnProbability: 0.1,
    };
  }

  return market;
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const original = league();
const before = structuredClone(original);

const result = runLeagueOutrightResolutionRound(
  original,
  provider
);

assert.equal(result.summary.evaluated, 5);
pass("All cleared-waiver records evaluated");

assert.equal(result.summary.executed, 2);
assert.equal(result.summary.outrighted, 1);
assert.equal(result.summary.electedFreeAgency, 1);
pass("Multiple transaction paths executed");

assert.equal(
  result.universe.players.find(
    player => player.id === 100
  )?.rosterStatus,
  "minor-league"
);
pass("First organization assignment completed");

assert.equal(
  result.universe.players.find(
    player => player.id === 200
  )?.rosterStatus,
  "free-agent"
);
pass("Second organization election completed");

assert.equal(result.summary.consentRefused, 1);
assert.equal(
  result.universe.dfaRecords!.find(
    record => record.playerId === 300
  )?.status,
  "cleared-waivers"
);
pass("Refused consent remains unresolved");

assert.equal(result.summary.requiresReview, 1);
pass("Unknown assignment rights flagged");

assert.equal(result.summary.deadlineExpired, 1);
pass("Expired DFA records identified");

assert.equal(result.results[0].playerId, 500);
assert.equal(result.results[1].playerId, 200);
pass("Resolution deadlines prioritized");

assert.equal(result.summary.executionErrors, 0);
pass("Valid round completes without execution errors");

assert.equal(
  result.universe.retainedSalaryObligations!.length,
  1
);
pass("Election financial obligation preserved");

const repeated = runLeagueOutrightResolutionRound(
  result.universe,
  provider
);

assert.equal(repeated.summary.executed, 0);
assert.equal(repeated.summary.evaluated, 3);
assert.equal(
  repeated.universe.transactions.length,
  result.universe.transactions.length
);
pass("Completed transactions cannot execute twice");

const waiting = fixture();
waiting.dfaRecords![0].status = "on-waivers";

const skipped = runLeagueOutrightResolutionRound(
  waiting,
  provider
);

assert.equal(skipped.summary.evaluated, 0);
assert.equal(skipped.universe, waiting);
pass("Open waiver records excluded");

const isolated = runLeagueOutrightResolutionRound(
  league(),
  (universe, playerId) => {
    if (playerId === 200) {
      throw new Error("Missing projection data.");
    }

    return provider(universe, playerId);
  }
);

assert.equal(isolated.summary.executionErrors, 1);
assert.equal(isolated.summary.outrighted, 1);
assert.equal(isolated.summary.executed, 1);
pass("Individual errors do not stop remaining organizations");

const duplicate = fixture();

duplicate.dfaRecords!.push({
  ...duplicate.dfaRecords![0],
});

assert.throws(
  () => runLeagueOutrightResolutionRound(
    duplicate,
    provider
  ),
  /Duplicate DFA record identifiers/
);
pass("Duplicate DFA identifiers rejected");

let updatedContextObserved = false;

runLeagueOutrightResolutionRound(
  league(),
  (universe, playerId) => {
    if (playerId === 100) {
      updatedContextObserved =
        universe.players.find(
          player => player.id === 200
        )?.rosterStatus === "free-agent";
    }

    return provider(universe, playerId);
  }
);

assert.equal(updatedContextObserved, true);
pass("Context provider receives updated universe");

assert.deepEqual(original, before);
pass("Original universe preserved");

console.log("\nLEAGUE OUTRIGHT RESOLUTION ROUND TESTS: PASS");
