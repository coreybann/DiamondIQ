import {
  runDailyDFAResolution,
} from "../../src/lib/play-gm/runDailyDFAResolution";

import {
  runDailyOutrightResolution,
} from "../../src/lib/play-gm/runDailyOutrightResolution";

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
  const universe = baseCalendarFixture();

  const mlbTeamIds = [
    108, 109, 110, 111, 112, 113,
    114, 115, 116, 117, 118, 119,
    120, 121, 133, 134, 135, 136,
    137, 138, 139, 140, 141, 142,
    143, 144, 145, 146, 147, 158,
  ];

  const existingIds = new Set(
    universe.teams.map(team => team.id)
  );

  for (const teamId of mlbTeamIds) {
    if (existingIds.has(teamId)) continue;

    universe.teams.push({
      id: teamId,
      name: `Test Organization ${teamId}`,
      abbreviation: `T${teamId}`,
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    });
  }

  assert.equal(universe.teams.length, 30);

  assert.equal(
    new Set(universe.teams.map(team => team.id)).size,
    30
  );

  return universe;
}

function baseCalendarFixture(): GMUniverse {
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



import {
  processFranchiseDay,
  type FranchiseDayInputs,
} from "../../src/lib/play-gm/advanceFranchiseDay";

function inputs(): FranchiseDayInputs {
  return {
    humanTeamId: 147,
    regularSeasonOpeningDate: "2026-03-26",
    championshipSeasonStartDates: [
      "2025-03-27",
      "2026-03-26",
    ],
    valuations: [],
    projections: new Map(),
    historicalWarByPlayer: new Map(),
    protections: new Map(),
  };
}

function emptyCalendar(): GMUniverse {
  const universe = fixture();
  universe.dfaRecords = [];
  return universe;
}

{
  const universe = emptyCalendar();
  const result = processFranchiseDay(universe, inputs());

  assert.equal(result.advanced, true);
  assert.equal(result.previousDate, "2026-11-18");
  assert.equal(result.currentDate, "2026-11-19");
  assert.equal(result.universe.currentDate, "2026-11-19");
  assert.equal(result.universe.season, 2027);
  assert.equal(result.reason, null);

  pass("Calendar advances exactly one day");
}

{
  const universe = emptyCalendar();
  const snapshot = JSON.stringify(universe);

  processFranchiseDay(universe, inputs());

  assert.equal(JSON.stringify(universe), snapshot);

  pass("Calendar processing preserves original universe");
}

{
  const universe = emptyCalendar();
  const result = processFranchiseDay(universe, inputs());

  assert.deepEqual(
    result.universe.players.map(player => {
      const { minorLeagueOptions, ...rosterData } = player;
      return rosterData;
    }),
    universe.players.map(player => {
      const { minorLeagueOptions, ...rosterData } = player;
      return rosterData;
    })
  );

  for (const player of result.universe.players) {
    const previous = universe.players.find(
      entry => entry.id === player.id
    );

    assert.ok(previous);

    if (previous.minorLeagueOptions) {
      assert.deepEqual(
        player.minorLeagueOptions,
        previous.minorLeagueOptions
      );
    } else if (player.minorLeagueOptions) {
      assert.deepEqual(player.minorLeagueOptions, {
        remainingOptionYears: null,
        season: universe.season,
        optionUsedThisSeason: false,
        optionalAssignmentsThisSeason: 0,
        optionalAssignmentDaysThisSeason: 0,
        lastOptionalAssignmentDate: null,
        lastRecallDate: null,
        source: "unknown",
      });
    }
  }
  assert.deepEqual(result.universe.teams, universe.teams);

  pass("Calendar advancement preserves roster and payroll data");
}

{
  const universe = emptyCalendar();
  const first = processFranchiseDay(universe, inputs());
  const second = processFranchiseDay(first.universe, inputs());

  assert.equal(second.currentDate, "2026-11-20");

  pass("Consecutive daily advancement supported");
}

{
  const universe = emptyCalendar();
  universe.currentDate = "2026-11-30";

  const result = processFranchiseDay(universe, inputs());

  assert.equal(result.advanced, true);
  assert.equal(result.currentDate, "2026-12-01");

  pass("Calendar advances across month boundaries");
}

{
  const universe = fixture();
  universe.currentDate = "2026-11-21";

  const result = processFranchiseDay(universe, inputs());

  assert.equal(result.advanced, false);
  assert.equal(result.currentDate, universe.currentDate);
  assert.ok(result.reason);

  pass("Unresolved human DFA deadline blocks advancement");
}

{
  const universe = emptyCalendar();
  universe.currentDate = "2026-12-31";

  const result = processFranchiseDay(universe, inputs());

  assert.equal(result.advanced, true);
  assert.equal(result.seasonTransitionRequired, false);
  assert.equal(result.currentDate, "2027-01-01");
  assert.equal(result.universe.currentDate, "2027-01-01");
  assert.equal(result.universe.season, 2027);

  pass("Calendar year advances within existing championship season");
}

{
  const universe = emptyCalendar();
  universe.currentDate = "2027-12-31";

  const result = processFranchiseDay(universe, inputs());

  assert.equal(result.advanced, false);
  assert.equal(result.seasonTransitionRequired, true);
  assert.equal(result.currentDate, "2027-12-31");
  assert.equal(result.universe.season, 2027);

  pass("Unauthorized championship season transition blocked");
}

{
  const universe = emptyCalendar();

  assert.throws(() =>
    processFranchiseDay(universe, {
      ...inputs(),
      humanTeamId: 999,
    })
  );

  pass("Invalid human organization rejected");
}

{
  const universe = emptyCalendar();

  const result = processFranchiseDay(universe, inputs());

  assert.equal(
    result.daily.summary.transactionsCreated,
    0
  );

  assert.deepEqual(
    result.universe.transactions,
    universe.transactions
  );

  pass("Empty transaction day creates no artificial transactions");
}

console.log("\nCALENDAR ADVANCEMENT TESTS: PASS");
