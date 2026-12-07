import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  buildAIOutrightDecisionContextProvider,
  estimateOutrightMLBReturnProbability,
} from "../../src/lib/play-gm/buildAIOutrightDecisionContextProvider";
import {
  evaluateAIOutrightPlayerDecision,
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

const original = fixture();
const before = structuredClone(original);

const projections = new Map([
  [100, {
    playerId: 100,
    projectedWar: 1.5,
    season: 2027 as const,
  }],
]);

const provider =
  buildAIOutrightDecisionContextProvider(
    [],
    projections
  );

const context = provider(original, 100, 147);

assert.equal(context.projectedWar, 1.5);
pass("Existing WAR projection reused");

assert.equal(context.marketAnnualSalaryMillions, null);
pass("Missing market valuation remains unknown");

assert.equal(context.guaranteedSalaryAtRiskMillions, null);
pass("Unknown financial exposure preserved");

assert.ok(context.mlbReturnProbability !== null);
assert.ok(context.mlbReturnProbability >= 0);
assert.ok(context.mlbReturnProbability <= 1);
pass("MLB return estimate remains within bounds");

const stronger = estimateOutrightMLBReturnProbability(
  original, 100, 147, 3
);

const weaker = estimateOutrightMLBReturnProbability(
  original, 100, 147, -1
);

assert.ok(stronger! > weaker!);
pass("Stronger performance improves return opportunity");

const crowded = fixture();

for (const id of [200, 300]) {
  crowded.players.push({
    ...structuredClone(crowded.players[0]),
    id,
    name: `Player ${id}`,
    rosterStatus: "40-man",
    onFortyMan: true,
  });

  crowded.teams[0].playerIds.push(id);
}

const crowdedContext = provider(crowded, 100, 147);

assert.ok(
  crowdedContext.mlbReturnProbability! <
    context.mlbReturnProbability!
);
pass("Positional competition reduces return opportunity");

crowded.players[1].onFortyMan = false;
crowded.players[1].rosterStatus = "minor-league";

const updatedContext = provider(crowded, 100, 147);

assert.ok(
  updatedContext.mlbReturnProbability! >
    crowdedContext.mlbReturnProbability!
);
pass("Context responds to updated roster depth");

const salaryProvider =
  buildAIOutrightDecisionContextProvider(
    [],
    projections,
    new Map([[100, 5]])
  );

assert.equal(
  salaryProvider(original, 100, 147)
    .guaranteedSalaryAtRiskMillions,
  5
);
pass("Supplied salary exposure reused");

const zeroProvider =
  buildAIOutrightDecisionContextProvider(
    [],
    projections,
    new Map([[100, 0]])
  );

assert.equal(
  zeroProvider(original, 100, 147)
    .guaranteedSalaryAtRiskMillions,
  0
);
pass("Confirmed zero exposure distinguished from unknown");

const missingProvider =
  buildAIOutrightDecisionContextProvider(
    [],
    new Map()
  );

const missing = missingProvider(original, 100, 147);

assert.equal(missing.projectedWar, null);
assert.equal(missing.mlbReturnProbability, null);
pass("Missing projection prevents return estimate");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    original.players[0],
    missing
  ).decision,
  "accept-assignment"
);
pass("Unrestricted assignments remain executable");

const veteran = fixture();

veteran.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

assert.equal(
  evaluateAIOutrightPlayerDecision(
    veteran.players[0],
    provider(veteran, 100, 147)
  ).requiresReview,
  true
);
pass("Incomplete veteran decision context protected");

assert.throws(
  () => provider(original, 100, 111),
  /Invalid outright context ownership/
);
pass("Invalid organization context rejected");

assert.throws(
  () => estimateOutrightMLBReturnProbability(
    original, 100, 147, NaN
  ),
  /Invalid projected WAR/
);
pass("Invalid performance projection rejected");

const invalidSalaryProvider =
  buildAIOutrightDecisionContextProvider(
    [],
    projections,
    new Map([[100, -1]])
  );

assert.throws(
  () => invalidSalaryProvider(original, 100, 147),
  /Invalid guaranteed salary exposure/
);
pass("Invalid salary exposure rejected");

assert.deepEqual(original, before);
assert.equal(projections.size, 1);
pass("Original universe and projections preserved");

console.log("\nOUTRIGHT DECISION CONTEXT TESTS: PASS");
