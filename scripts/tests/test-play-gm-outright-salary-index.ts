import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMOutrightContractProtection,
} from "../../src/lib/play-gm/evaluateOutrightSalaryExposure";
import {
  buildOutrightSalaryExposureIndex,
} from "../../src/lib/play-gm/buildOutrightSalaryExposureIndex";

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

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

for (const id of [200, 300, 400, 500]) {
  universe.players.push({
    ...structuredClone(universe.players[0]),
    id,
    name: `Player ${id}`,
    assignmentRights: {
      majorLeagueServiceDays:
        id === 400 ? 100 : 516,
      previousCareerOutrights: 0,
      priorSeasonSuperTwo: false,
    },
  });

  universe.teams[0].playerIds.push(id);

  universe.dfaRecords!.push({
    ...structuredClone(universe.dfaRecords![0]),
    id: `dfa-${id}`,
    playerId: id,
    status: id === 500
      ? "outrighted"
      : "cleared-waivers",
  });
}

const protections =
  new Map<number, GMOutrightContractProtection>([
    [100, {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: 5,
    }],
    [200, {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: 2,
    }],
    [400, {
      remainingGuaranteedSalaryMillions: 1,
      guaranteedSalaryProtectedOnElectionMillions: 0,
    }],
  ]);

const before = structuredClone(universe);
const protectionBefore = structuredClone(protections);

const result = buildOutrightSalaryExposureIndex(
  universe,
  protections
);

assert.equal(result.summary.evaluated, 4);
pass("All unresolved DFA players evaluated");

assert.equal(result.salaryRiskByPlayer.get(100), 0);
assert.equal(result.summary.noExposure, 1);
pass("Confirmed salary protection indexed");

assert.equal(result.salaryRiskByPlayer.get(200), 3);
assert.equal(result.summary.salaryAtRisk, 1);
pass("Partial salary exposure indexed");

assert.equal(result.salaryRiskByPlayer.get(300), null);
assert.equal(result.summary.requiresReview, 1);
pass("Missing contractual protection flagged");

assert.equal(result.salaryRiskByPlayer.get(400), null);
assert.equal(result.summary.ineligible, 1);
pass("Ineligible election rights protected");

assert.equal(result.salaryRiskByPlayer.has(500), false);
pass("Resolved DFA records excluded");

assert.equal(result.evaluations.size, 4);
pass("Individual financial evaluations retained");

const duplicate = structuredClone(universe);

duplicate.dfaRecords!.push({
  ...duplicate.dfaRecords![0],
  id: "duplicate-record",
});

assert.throws(
  () => buildOutrightSalaryExposureIndex(
    duplicate,
    protections
  ),
  /Duplicate unresolved DFA salary exposure/
);
pass("Duplicate unresolved player records rejected");

const invalid = structuredClone(universe);
invalid.players[0].organizationId = 111;

assert.throws(
  () => buildOutrightSalaryExposureIndex(
    invalid,
    protections
  ),
  /Invalid DFA salary exposure ownership/
);
pass("Invalid player ownership rejected");

const empty = fixture();
empty.dfaRecords = [];

const emptyResult =
  buildOutrightSalaryExposureIndex(
    empty,
    protections
  );

assert.equal(emptyResult.summary.evaluated, 0);
assert.equal(emptyResult.salaryRiskByPlayer.size, 0);
pass("Empty DFA queue supported");

const unknown = buildOutrightSalaryExposureIndex(
  universe,
  new Map()
);

assert.equal(unknown.summary.requiresReview, 3);
assert.equal(unknown.summary.noExposure, 0);
pass("Missing protections never assumed to be zero");

assert.deepEqual(universe, before);
assert.deepEqual(protections, protectionBefore);
pass("Original universe and contract protections preserved");

console.log("OUTRIGHT SALARY EXPOSURE INDEX TESTS: PASS");
