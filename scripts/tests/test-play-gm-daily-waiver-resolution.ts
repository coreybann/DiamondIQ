import {
  runDailyWaiverResolution,
} from "../../src/lib/play-gm/runDailyWaiverResolution";

import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

import assert from "node:assert/strict";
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
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedOutrightResolutionRound";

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

universe.dfaRecords![0].status = "on-waivers";

for (const id of [200, 300]) {
  universe.players.push({
    ...structuredClone(universe.players[0]),
    id,
    name: `Waiver Test Player ${id}`,
  });

  universe.teams[0].playerIds.push(id);
}

universe.dfaRecords!.push(
  {
    ...structuredClone(universe.dfaRecords![0]),
    id: "dfa-2",
    playerId: 200,
    waiverStartDate: "2026-11-17",
    waiverDeadline: "2026-11-19",
  },
  {
    ...structuredClone(universe.dfaRecords![0]),
    id: "dfa-3",
    playerId: 300,
    waiverDeadline: null,
  }
);

const before = structuredClone(universe);

function run(input: GMUniverse) {
  return runDailyWaiverResolution(
    input,
    "2027-04-01",
    ["2026-03-25", "2027-04-01"]
  );
}

const daily = run(universe);

assert.equal(daily.summary.evaluated, 3);
pass("All outstanding waiver records evaluated");

assert.equal(daily.summary.cleared, 1);
pass("Completed unclaimed waiver automatically cleared");

assert.equal(daily.summary.awarded, 0);
pass("No unsupported waiver awards created");

assert.equal(
  daily.universe.dfaRecords!.find(
    record => record.id === "dfa-1"
  )!.status,
  "cleared-waivers"
);
pass("Completed waiver record correctly updated");

assert.equal(
  daily.universe.dfaRecords!.find(
    record => record.id === "dfa-2"
  )!.status,
  "on-waivers"
);
pass("Open waiver period remains pending");

assert.equal(
  daily.universe.dfaRecords!.find(
    record => record.id === "dfa-3"
  )!.status,
  "on-waivers"
);
pass("Invalid waiver record remains unresolved");

assert.equal(daily.summary.updated, 1);
assert.equal(daily.summary.unresolved, 2);
pass("Daily waiver summary accurately recorded");

assert.equal(daily.universe.transactions.length, 1);
pass("Only successful clearance transaction recorded");

assert.deepEqual(
  daily.universe.teams,
  universe.teams
);
pass("Unclaimed waivers preserve ownership and payroll");

assert.equal(
  daily.universe.currentDate,
  universe.currentDate
);
pass("Daily waiver processing preserves calendar date");

const repeated = run(daily.universe);

assert.equal(repeated.summary.cleared, 0);
assert.equal(repeated.summary.updated, 0);
assert.deepEqual(repeated.universe, daily.universe);
pass("Repeated processing prevents duplicate clearance");

const empty = run({
  ...universe,
  dfaRecords: [],
});

assert.equal(empty.summary.evaluated, 0);
assert.equal(empty.summary.updated, 0);
pass("Empty waiver queue supported");

assert.throws(
  () => run({
    ...universe,
    dfaRecords: [
      universe.dfaRecords![0],
      structuredClone(universe.dfaRecords![0]),
    ],
  }),
  /Duplicate DFA record identifiers/
);
pass("Duplicate waiver records rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nDAILY WAIVER RESOLUTION TESTS: PASS");
