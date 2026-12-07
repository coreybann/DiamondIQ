import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  evaluateDeferredOutrightElectionWindow,
} from "../../src/lib/play-gm/evaluateDeferredOutrightElectionWindow";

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

const playerId = universe.players[0].id;
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const assigned = outrightPlayerAssignment(
  universe,
  teamId,
  recordId,
  {
    playerId,
    dfaRecordId: recordId,
    decision: "accept-assignment",
    decisionDate: universe.currentDate,
    writtenConsent: false,
  }
);


const before = structuredClone(assigned);

const calendar = {
  season: 2027,
  seasonEndDate: "2027-10-03",
};

function evaluate(date: string) {
  return evaluateDeferredOutrightElectionWindow(
    { ...assigned, currentDate: date },
    playerId,
    calendar
  );
}

const waiting = evaluate("2027-07-01");

assert.equal(waiting.windowStatus, "not-open");
assert.equal(waiting.canElect, false);
pass("In-season deferred elections remain unavailable");

assert.equal(waiting.windowStartDate, "2027-10-04");
assert.equal(waiting.windowEndDate, "2027-10-15");
pass("Election window calculated from season calendar");

assert.equal(evaluate("2027-10-03").canElect, false);
pass("Season-ending date excluded");

assert.equal(evaluate("2027-10-04").canElect, true);
pass("Election window opens following season end");

assert.equal(evaluate("2027-10-10").canElect, true);
pass("Election permitted within valid window");

assert.equal(evaluate("2027-10-15").canElect, true);
pass("Election deadline included");

const expired = evaluate("2027-10-16");

assert.equal(expired.windowStatus, "expired");
assert.equal(expired.canElect, false);
pass("Expired election window protected");


assert.throws(
  () => evaluateDeferredOutrightElectionWindow(
    { ...assigned, currentDate: "2027-10-21" },
    playerId,
    {
      season: 2027,
      seasonEndDate: "2027-10-20",
    }
  ),
  /calendar requires review/
);
pass("Unsupported following-year extension prevented");

function evaluatePostseason(
  date: string,
  finalPostseasonGameDate: string | null
) {
  return evaluateDeferredOutrightElectionWindow(
    { ...assigned, currentDate: date },
    playerId,
    {
      ...calendar,
      finalPostseasonGameDate,
    }
  );
}

const earlyExit = evaluatePostseason(
  "2027-10-15",
  "2027-10-08"
);

assert.equal(earlyExit.windowEndDate, "2027-10-15");
assert.equal(earlyExit.canElect, true);
pass("Early postseason elimination preserves October 15 deadline");

const extended = evaluatePostseason(
  "2027-10-20",
  "2027-10-19"
);

assert.equal(extended.windowEndDate, "2027-10-21");
assert.equal(extended.canElect, true);
pass("Postseason participation extends election deadline");

assert.equal(extended.deadlineEasternTime, "20:00");
pass("Postseason deadline Eastern Time cutoff recorded");

assert.equal(
  evaluatePostseason(
    "2027-10-21", "2027-10-19"
  ).canElect,
  true
);
pass("Extended deadline included at daily resolution");

assert.equal(
  evaluatePostseason(
    "2027-10-22", "2027-10-19"
  ).windowStatus,
  "expired"
);
pass("Election expires following extended deadline");

const worldSeries = evaluatePostseason(
  "2027-11-02",
  "2027-11-01"
);

assert.equal(worldSeries.windowEndDate, "2027-11-03");
assert.equal(worldSeries.canElect, true);
pass("World Series participation extends election period");

assert.equal(
  evaluatePostseason(
    "2027-11-04", "2027-11-01"
  ).canElect,
  false
);
pass("World Series election rights expire correctly");

const noPostseason = evaluatePostseason(
  "2027-10-16",
  null
);

assert.equal(noPostseason.windowEndDate, "2027-10-15");
assert.equal(noPostseason.canElect, false);
pass("Non-postseason organizations retain standard deadline");

for (const invalidDate of [
  "2027-10-02",
  "2027-10-03",
  "2028-10-20",
]) {
  assert.throws(
    () => evaluatePostseason(
      "2027-10-20", invalidDate
    ),
    /Invalid deferred election postseason calendar/
  );
}
pass("Inconsistent postseason calendars rejected");

assert.throws(
  () => evaluatePostseason(
    "2027-10-20", "2027-10-32"
  ),
  /Invalid deferred election date/
);
pass("Invalid postseason dates rejected");

const absent = evaluateDeferredOutrightElectionWindow(
  universe,
  playerId,
  calendar
);

assert.equal(absent.windowStatus, "unavailable");
assert.equal(absent.canElect, false);
pass("Missing election rights prevent execution");

const promoted = structuredClone(assigned);

promoted.players[0].rosterStatus = "40-man";
promoted.players[0].onFortyMan = true;

promoted.currentDate = "2027-10-10";

assert.equal(
  evaluateDeferredOutrightElectionWindow(
    promoted, playerId, calendar
  ).canElect,
  false
);
pass("Major League roster return blocks election");

assert.throws(
  () => evaluateDeferredOutrightElectionWindow(
    assigned,
    playerId,
    {
      season: 2026,
      seasonEndDate: "2026-10-04",
    }
  ),
  /Assignment occurs after applicable season end/
);
pass("Incorrect assignment season rejected");

assert.throws(
  () => evaluateDeferredOutrightElectionWindow(
    assigned,
    playerId,
    {
      season: 2027,
      seasonEndDate: "2028-10-03",
    }
  ),
  /calendar mismatch/
);
pass("Inconsistent calendar year rejected");

assert.throws(
  () => evaluateDeferredOutrightElectionWindow(
    assigned,
    playerId,
    {
      season: 2027,
      seasonEndDate: "2027-02-30",
    }
  ),
  /Invalid deferred election date/
);
pass("Invalid calendar dates rejected");

assert.deepEqual(assigned, before);
pass("Original universe and election rights preserved");

console.log(
  "\nDEFERRED ELECTION WINDOW TESTS: PASS"
);
