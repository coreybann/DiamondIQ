import { migrateDFADeadlines } from "../../src/lib/play-gm/migrateDFADeadlines";
import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { prepareDFAReleaseRecovery, canRecoverDFARelease } from "../../src/lib/play-gm/prepareDFAReleaseRecovery";
import { calculateWaiverDeadline } from "../../src/lib/play-gm/calculateWaiverDeadline";
import { placeDFAPlayerOnReleaseWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { clearReleaseWaivers } from "../../src/lib/play-gm/clearReleaseWaivers";
import { executeUnclaimedRelease } from "../../src/lib/play-gm/executeUnclaimedRelease";
import { evaluateOutrightCalendarAdvancement } from "../../src/lib/play-gm/evaluateOutrightCalendarAdvancement";
import { validateUniverseRosters } from "../../src/lib/play-gm/validateUniverseRosters";

function fixture(): GMUniverse {return {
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

function fullFixture(date: string): GMUniverse {
  const u = fixture();
  u.currentDate = date;

  u.players[0].assignmentRights = {
    majorLeagueServiceDays: null,
    previousCareerOutrights: null,
    priorSeasonSuperTwo: null,
  };

  for (const id of [
    108,109,110,111,112,113,114,115,116,117,
    118,119,120,121,133,134,135,136,137,138,
    139,140,141,142,143,144,145,146,147,158
  ]) {
    if (u.teams.some(team => team.id === id)) continue;

    u.teams.push({
      id,
      name: `Organization ${id}`,
      abbreviation: `T${id}`,
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    });
  }

  return u;
}

for (const date of ["2026-11-21", "2026-11-22"]) {
  const u = fullFixture(date);
  const original = structuredClone(u);
  const deadline = calculateWaiverDeadline(date);

  assert.equal(canRecoverDFARelease(u, 147, "dfa-1"), true);

  const prepared = prepareDFAReleaseRecovery(
    u, 147, "dfa-1"
  );

  assert.equal(
    prepared.dfaRecords![0].resolutionDeadline,
    deadline
  );

  assert.deepEqual(u, original);
  assert.deepEqual(prepared.players, u.players);
  assert.equal(
    prepared.transactions.length,
    u.transactions.length + 1
  );

  const placed = placeDFAPlayerOnReleaseWaivers(
    prepared, 147, "dfa-1", deadline
  );

  const nextDay = new Date(date + "T00:00:00Z");
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  assert.equal(
    evaluateOutrightCalendarAdvancement(
      placed, 147, nextDay.toISOString().slice(0, 10)
    ).canAdvance,
    true
  );

  const migratedPlacement = migrateDFADeadlines(placed);

  assert.equal(migratedPlacement.migrated, false);
  assert.deepEqual(migratedPlacement.universe, placed);

  console.log("Active recovery save migration: PASS");

  const releaseId = placed.releaseWaiverRecords![0].id;

  const clearanceDate = new Date(deadline + "T00:00:00Z");
  clearanceDate.setUTCDate(clearanceDate.getUTCDate() + 1);

  const cleared = clearReleaseWaivers(
    {
      ...placed,
      currentDate: clearanceDate.toISOString().slice(0, 10),
    },
    releaseId
  );

  const released = executeUnclaimedRelease(
    cleared, releaseId, null
  );

  assert.equal(released.players[0].organizationId, null);
  assert.equal(released.players[0].rosterStatus, "free-agent");
  assert.equal(released.dfaRecords![0].status, "released");
  assert.equal(released.releaseWaiverRecords![0].status, "released");
  assert.equal(released.retainedSalaryObligations!.length, 1);

  validateUniverseRosters(released.teams, released.players);

  const migratedRelease = migrateDFADeadlines(released);

  assert.equal(migratedRelease.migrated, false);
  assert.deepEqual(migratedRelease.universe, released);

  const undocumented = structuredClone(released);
  undocumented.transactions = undocumented.transactions.filter(
    transaction => !transaction.description.startsWith(
      "Simulation DFA recovery:"
    )
  );

  assert.throws(
    () => migrateDFADeadlines(undocumented),
    /Unrecognized DFA deadline/
  );

  console.log("Completed recovery save migration: PASS");
  console.log("Undocumented deadline extension rejected: PASS");


  console.log(`Complete recovery lifecycle (${date}): PASS`);
}

const pending = fullFixture("2026-11-21");
pending.dfaRecords![0].status = "pending";

assert.equal(
  canRecoverDFARelease(pending, 147, "dfa-1"),
  false
);

const cleared = fullFixture("2026-11-21");

assert.equal(
  canRecoverDFARelease(cleared, 111, "dfa-1"),
  false
);

assert.equal(
  canRecoverDFARelease(cleared, 147, "missing"),
  false
);

const early = fullFixture("2026-11-18");

assert.equal(
  canRecoverDFARelease(early, 147, "dfa-1"),
  false
);

console.log("Normal DFA restrictions preserved: PASS");
console.log("DFA RELEASE RECOVERY TESTS: PASS");
