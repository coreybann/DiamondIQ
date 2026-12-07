import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import {
  runDynamicLeagueOutrightResolutionRound,
} from "../../src/lib/play-gm/runDynamicLeagueOutrightResolutionRound";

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

const result =
  runDynamicLeagueOutrightResolutionRound(
    original,
    [],
    projections
  );

assert.equal(result.summary.evaluated, 1);
assert.equal(result.summary.executed, 1);
assert.equal(result.summary.outrighted, 1);
pass("Dynamic outright resolution executes");

assert.equal(
  result.universe.players[0].rosterStatus,
  "minor-league"
);
pass("Dynamic pipeline updates player roster status");

assert.equal(
  result.universe.dfaRecords![0].status,
  "outrighted"
);
pass("Dynamic pipeline resolves DFA record");

assert.deepEqual(
  result.universe.teams,
  original.teams
);
pass("Organization payroll and ownership preserved");

const veteran = fixture();

veteran.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

const veteranResult =
  runDynamicLeagueOutrightResolutionRound(
    veteran,
    [],
    projections
  );

assert.equal(veteranResult.summary.requiresReview, 1);
assert.equal(veteranResult.summary.executed, 0);
assert.equal(veteranResult.universe, veteran);
pass("Incomplete veteran market context protected");

const unknown = fixture();
unknown.players[0].assignmentRights = undefined;

const unknownResult =
  runDynamicLeagueOutrightResolutionRound(
    unknown,
    [],
    projections
  );

assert.equal(unknownResult.summary.requiresReview, 1);
assert.equal(unknownResult.summary.executed, 0);
pass("Unknown assignment rights protected");

const missingProjection =
  runDynamicLeagueOutrightResolutionRound(
    fixture(),
    [],
    new Map()
  );

assert.equal(missingProjection.summary.outrighted, 1);
pass("Unrestricted assignment works without projections");

const repeated =
  runDynamicLeagueOutrightResolutionRound(
    result.universe,
    [],
    projections
  );

assert.equal(repeated.summary.evaluated, 0);
assert.equal(repeated.summary.executed, 0);
assert.equal(repeated.universe, result.universe);
pass("Repeated dynamic resolution prevents duplicates");

const mixed = fixture();

mixed.teams.push({
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
  playerIds: [200],
  payrollMillions: 100,
  payrollKnown: true,
});

mixed.players.push({
  ...structuredClone(mixed.players[0]),
  id: 200,
  name: "Second Player",
  organizationId: 111,
});

mixed.dfaRecords!.push({
  ...structuredClone(mixed.dfaRecords![0]),
  id: "dfa-2",
  playerId: 200,
  teamId: 111,
});

const mixedResult =
  runDynamicLeagueOutrightResolutionRound(
    mixed,
    [],
    projections
  );

assert.equal(mixedResult.summary.evaluated, 2);
assert.equal(mixedResult.summary.outrighted, 2);
assert.equal(mixedResult.summary.executionErrors, 0);
pass("Multiple organizations processed dynamically");

assert.equal(
  mixedResult.universe.transactions.length,
  2
);
pass("League transactions recorded independently");

const invalidRisk =
  runDynamicLeagueOutrightResolutionRound(
    fixture(),
    [],
    projections,
    new Map([[100, -1]])
  );

assert.equal(invalidRisk.summary.executionErrors, 1);
assert.equal(invalidRisk.summary.executed, 0);
pass("Invalid financial context prevents execution");

assert.deepEqual(original, before);
assert.equal(projections.size, 1);
pass("Original universe and projections preserved");

console.log(
  "\nDYNAMIC OUTRIGHT RESOLUTION TESTS: PASS"
);
