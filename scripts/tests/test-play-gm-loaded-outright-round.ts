import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import {
  loadDynamicLeagueOutrightResolutionRound,
} from "../../src/lib/play-gm/loadDynamicLeagueOutrightResolutionRound";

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

    return new Response(csv, {
      status: 200,
    });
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

    const before = structuredClone(universe);

    const projections =
      new Map<number, PlayerWarProjection>([
        [playerId, {
          playerId,
          projectedWar: 5,
          season: 2027,
        }],
      ]);

    const result =
      await loadDynamicLeagueOutrightResolutionRound(
        universe,
        [],
        projections,
        new Map([[playerId, 0]])
      );

    assert.equal(fetchCount, 1);
    pass("Historical WAR dataset loaded once per round");

    assert.ok(result.historicalWarPlayerCount > 1000);
    pass("League-wide historical coverage available");

    assert.deepEqual(
      result.generatedMarketValuationPlayerIds,
      [playerId]
    );
    pass("Market valuation generated from real historical WAR");

    assert.equal(
      result.marketValuations[0].projectedWar,
      5
    );
    pass("Existing WAR projection retained");

    assert.ok(
      result.marketValuations[0]
        .marketContract.aavMillions > 0
    );
    pass("Valid projected market contract generated");

    assert.equal(result.summary.executionErrors, 0);
    assert.equal(result.summary.requiresReview, 0);
    assert.equal(result.summary.executed, 1);
    pass("Loaded market data reaches transaction execution");

    const missingFinancials =
      await loadDynamicLeagueOutrightResolutionRound(
        universe,
        [],
        projections
      );

    assert.equal(
      missingFinancials.summary.requiresReview,
      1
    );

    assert.equal(
      missingFinancials.summary.executed,
      0
    );
    pass("Unknown financial exposure prevents execution");

    const unsupported = structuredClone(universe);
    unsupported.season = 2028;

    await assert.rejects(
      () => loadDynamicLeagueOutrightResolutionRound(
        unsupported,
        [],
        projections
      ),
      /only available for 2027/
    );
    pass("Unsupported simulation seasons protected");

    globalThis.fetch = async () =>
      new Response("", { status: 503 });

    await assert.rejects(
      () => loadDynamicLeagueOutrightResolutionRound(
        universe,
        [],
        projections
      ),
      /Unable to load league historical WAR/
    );
    pass("Dataset loading failure handled safely");

    assert.deepEqual(universe, before);
    pass("Original universe preserved");

    console.log(
      "LOADED OUTRIGHT RESOLUTION TESTS: PASS"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
