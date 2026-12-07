import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  loadFinanciallyEvaluatedOutrightResolutionRound,
} from "../../src/lib/play-gm/loadFinanciallyEvaluatedOutrightResolutionRound";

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

async function main() {
  const originalFetch = globalThis.fetch;

  const csv = readFileSync(
    "public/data/player-fwar-2024-2026-with-mlbamid.csv",
    "utf8"
  );

  let fetchCount = 0;

  globalThis.fetch = async input => {
    assert.equal(
      String(input),
      "/data/player-fwar-2024-2026-with-mlbamid.csv"
    );

    fetchCount++;

    return new Response(csv, { status: 200 });
  };

  try {
    const universe = fixture();
    const playerId = 592450;

    universe.players[0].id = playerId;
    universe.players[0].name = "Aaron Judge";
    universe.players[0].age = 34;
    universe.players[0].position = "RF";

    universe.players[0]
      .assignmentRights!.majorLeagueServiceDays = 860;

    universe.teams[0].playerIds = [playerId];
    universe.dfaRecords![0].playerId = playerId;

    const projections =
      new Map<number, PlayerWarProjection>([
        [playerId, {
          playerId,
          projectedWar: 5,
          season: 2027,
        }],
      ]);

    const protections =
      new Map<number, GMOutrightContractProtection>([
        [playerId, {
          remainingGuaranteedSalaryMillions: 20,
          guaranteedSalaryProtectedOnElectionMillions: 20,
        }],
      ]);

    const before = structuredClone(universe);
    const protectionsBefore = structuredClone(protections);
    const projectionsBefore = structuredClone(projections);

    const result =
      await loadFinanciallyEvaluatedOutrightResolutionRound(
        universe,
        [],
        projections,
        protections
      );

    assert.equal(fetchCount, 1);
    pass("Historical WAR loaded once");

    assert.ok(result.historicalWarPlayerCount > 1000);
    pass("League-wide historical coverage available");

    assert.deepEqual(
      result.generatedMarketValuationPlayerIds,
      [playerId]
    );
    pass("Real historical data generates market valuation");

    assert.equal(
      result.marketValuations[0].projectedWar,
      5
    );
    pass("Existing performance projection retained");

    assert.equal(
      result.financials.salaryRiskByPlayer.get(playerId),
      0
    );
    pass("Contractual salary protection evaluated");

    assert.equal(
      result.normalization
        .annualizedRiskByPlayer.get(playerId),
      0
    );
    pass("Financial exposure normalized automatically");

    assert.equal(result.summary.executed, 1);
    assert.equal(result.summary.executionErrors, 0);
    pass("Complete loaded financial context enables execution");

    const unknown =
      await loadFinanciallyEvaluatedOutrightResolutionRound(
        universe,
        [],
        projections,
        new Map()
      );

    assert.equal(unknown.summary.requiresReview, 1);
    assert.equal(unknown.summary.executed, 0);
    pass("Missing contractual information prevents execution");

    const repeated =
      await loadFinanciallyEvaluatedOutrightResolutionRound(
        result.universe,
        [],
        projections,
        protections
      );

    assert.equal(repeated.summary.executed, 0);
    pass("Repeated execution prevents duplicate transactions");

    const unsupported = structuredClone(universe);
    unsupported.season = 2028;

    await assert.rejects(
      () =>
        loadFinanciallyEvaluatedOutrightResolutionRound(
          unsupported,
          [],
          projections,
          protections
        ),
      /only available for 2027/
    );
    pass("Unsupported historical seasons protected");

    globalThis.fetch = async () =>
      new Response("", { status: 503 });

    await assert.rejects(
      () =>
        loadFinanciallyEvaluatedOutrightResolutionRound(
          universe,
          [],
          projections,
          protections
        ),
      /Unable to load league historical WAR/
    );
    pass("Historical dataset failure handled safely");

    assert.deepEqual(universe, before);
    assert.deepEqual(protections, protectionsBefore);
    assert.deepEqual(projections, projectionsBefore);
    pass("Original universe and financial inputs preserved");

    console.log(
      "LOADED FINANCIAL OUTRIGHT ROUND TESTS: PASS"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
