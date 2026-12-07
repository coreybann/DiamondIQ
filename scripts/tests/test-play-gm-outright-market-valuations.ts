import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";
import {
  buildOutrightMarketValuations,
} from "../../src/lib/play-gm/buildOutrightMarketValuations";
import {
  buildAIOutrightDecisionContextProvider,
} from "../../src/lib/play-gm/buildAIOutrightDecisionContextProvider";
import {
  runDynamicLeagueOutrightResolutionRound,
} from "../../src/lib/play-gm/runDynamicLeagueOutrightResolutionRound";
import {
  canSignFreeAgent,
} from "../../src/lib/play-gm/canSignFreeAgent";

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

const projections = new Map<number, PlayerWarProjection>([
  [100, {
    playerId: 100,
    projectedWar: 1.5,
    season: 2027,
  }],
]);

const historical = new Map([[100, 3]]);

const result = buildOutrightMarketValuations(
  original,
  [],
  projections,
  historical
);

assert.deepEqual(result.generatedPlayerIds, [100]);
assert.equal(result.valuations.length, 1);
assert.equal(result.missingPlayerIds.length, 0);
pass("Missing DFA market valuation generated");

const expected = evaluateFreeAgentValue(
  {
    playerId: 100,
    age: original.players[0].age!,
    position: original.players[0].position,
    war2025_2026: 3,
  },
  projections
);

assert.deepEqual(result.valuations[0], expected);
pass("Existing contract valuation model reused");

assert.equal(
  result.valuations[0].projectedWar,
  1.5
);
pass("Existing WAR projection preserved");

const preserved = buildOutrightMarketValuations(
  original,
  result.valuations,
  projections,
  new Map()
);

assert.equal(preserved.generatedPlayerIds.length, 0);
assert.deepEqual(preserved.valuations, result.valuations);
pass("Existing market valuations preserved");

const missing = buildOutrightMarketValuations(
  original,
  [],
  projections,
  new Map()
);

assert.deepEqual(missing.missingPlayerIds, [100]);
assert.equal(missing.valuations.length, 0);
pass("Missing historical WAR remains unknown");

const fallback = buildOutrightMarketValuations(
  original,
  [],
  new Map(),
  historical
);

assert.equal(
  fallback.valuations[0].projectedWarSource,
  "historical-fallback"
);
assert.equal(fallback.valuations[0].projectedWar, 1.5);
pass("Historical performance fallback supported");

const unknownAge = fixture();
unknownAge.players[0].age = null;

assert.deepEqual(
  buildOutrightMarketValuations(
    unknownAge, [], projections, historical
  ).missingPlayerIds,
  [100]
);
pass("Unknown player age protected");

const resolved = fixture();
resolved.dfaRecords![0].status = "outrighted";

assert.equal(
  buildOutrightMarketValuations(
    resolved, [], projections, historical
  ).valuations.length,
  0
);
pass("Resolved DFA records excluded");

assert.throws(
  () => buildOutrightMarketValuations(
    original,
    [expected, expected],
    projections,
    historical
  ),
  /Duplicate outright market valuation/
);
pass("Duplicate existing valuations rejected");

const provider =
  buildAIOutrightDecisionContextProvider(
    result.valuations,
    projections,
    new Map([[100, 0]])
  );

const context = provider(original, 100, 147);

assert.equal(
  context.marketAnnualSalaryMillions,
  expected.marketContract.aavMillions
);
pass("DFA market context works without candidate registration");

assert.equal(
  canSignFreeAgent(original, 100).eligible,
  false
);
pass("Market valuation does not grant signing eligibility");

const veteran = fixture();

veteran.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

const round = runDynamicLeagueOutrightResolutionRound(
  veteran,
  result.valuations,
  projections,
  new Map([[100, 0]])
);

assert.equal(round.summary.executionErrors, 0);
assert.equal(round.summary.requiresReview, 0);
assert.equal(round.summary.executed, 1);
pass("Populated market valuation reaches transaction execution");

assert.deepEqual(original, before);
assert.equal(projections.size, 1);
assert.equal(historical.size, 1);
pass("Original universe and valuation inputs preserved");

const automatic = runDynamicLeagueOutrightResolutionRound(
  veteran,
  [],
  projections,
  new Map([[100, 0]]),
  historical
);

assert.deepEqual(
  automatic.generatedMarketValuationPlayerIds,
  [100]
);
pass("Dynamic pipeline automatically generates market valuations");

assert.equal(automatic.summary.executed, 1);
assert.equal(automatic.summary.executionErrors, 0);
pass("Automatically generated valuation enables execution");

assert.deepEqual(
  automatic.marketValuations[0],
  expected
);
pass("Generated valuation matches existing contract model");

const automaticMissing =
  runDynamicLeagueOutrightResolutionRound(
    veteran,
    [],
    projections,
    new Map([[100, 0]])
  );

assert.deepEqual(
  automaticMissing.missingMarketValuationPlayerIds,
  [100]
);
assert.equal(automaticMissing.summary.requiresReview, 1);
assert.equal(automaticMissing.summary.executed, 0);
pass("Missing historical performance prevents unsupported decisions");

const automaticPreserved =
  runDynamicLeagueOutrightResolutionRound(
    veteran,
    [expected],
    projections,
    new Map([[100, 0]]),
    historical
  );

assert.equal(
  automaticPreserved.generatedMarketValuationPlayerIds.length,
  0
);

assert.deepEqual(
  automaticPreserved.marketValuations,
  [expected]
);
pass("Automatic generation preserves existing valuations");

const veteranBefore = structuredClone(veteran);

runDynamicLeagueOutrightResolutionRound(
  veteran,
  [],
  projections,
  new Map([[100, 0]]),
  historical
);

assert.deepEqual(veteran, veteranBefore);
pass("Automatic market generation preserves original universe");

console.log("OUTRIGHT MARKET VALUATION TESTS: PASS");
