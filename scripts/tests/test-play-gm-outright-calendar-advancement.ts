import {
  evaluateOutrightCalendarAdvancement,
} from "../../src/lib/play-gm/evaluateOutrightCalendarAdvancement";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  runLeagueOutrightResolutionRound,
} from "../../src/lib/play-gm/runLeagueOutrightResolutionRound";

const universe = {
  season: 2027,
  currentDate: "2027-01-10",
  teams: [
    { id: 147, name: "New York Yankees" },
    { id: 111, name: "Boston Red Sox" },
  ],
  players: [],
  transactions: [],
  dfaRecords: [
    {
      id: "human-dfa",
      playerId: 100,
      teamId: 147,
      status: "cleared-waivers",
      designationDate: "2027-01-07",
      resolutionDeadline: "2027-01-14",
    },
    {
      id: "ai-dfa",
      playerId: 200,
      teamId: 111,
      status: "cleared-waivers",
      designationDate: "2027-01-07",
      resolutionDeadline: "2027-01-14",
    },
  ],
} as unknown as GMUniverse;


const before = structuredClone(universe);

function pass(message: string) {
  console.log(message + ": PASS");
}

function evaluate(date: string) {
  return evaluateOutrightCalendarAdvancement(
    universe, 147, date
  );
}

const early = evaluate("2027-01-12");

assert.equal(early.canAdvance, true);
assert.equal(early.safeTargetDate, "2027-01-12");
pass("Advancement before deadline permitted");

const deadline = evaluate("2027-01-14");

assert.equal(deadline.canAdvance, true);
pass("Advancement to deadline permitted");

const blocked = evaluate("2027-01-15");

assert.equal(blocked.canAdvance, false);
assert.equal(blocked.safeTargetDate, "2027-01-14");
pass("Advancement beyond deadline blocked");

assert.equal(blocked.blockingDecisionCount, 1);
assert.equal(blocked.blockingDecisions[0].playerId, 100);
pass("Only human GM decisions block advancement");

const extended = evaluate("2027-03-01");

assert.equal(extended.safeTargetDate, "2027-01-14");
pass("Extended simulation stops at outstanding deadline");

const overdue = evaluateOutrightCalendarAdvancement(
  { ...universe, currentDate: "2027-01-16" },
  147,
  "2027-01-17"
);

assert.equal(overdue.canAdvance, false);
assert.equal(overdue.safeTargetDate, "2027-01-16");
pass("Overdue decision prevents further advancement");

const empty = evaluateOutrightCalendarAdvancement(
  { ...universe, dfaRecords: [] },
  147,
  "2027-03-01"
);

assert.equal(empty.canAdvance, true);
pass("Empty decision queue permits advancement");

const aiOnly = evaluateOutrightCalendarAdvancement(
  {
    ...universe,
    dfaRecords: universe.dfaRecords!.filter(
      record => record.teamId === 111
    ),
  },
  147,
  "2027-03-01"
);

assert.equal(aiOnly.canAdvance, true);
pass("AI decisions do not block human calendar");

assert.throws(
  () => evaluate("2027-01-09"),
  /Cannot advance simulation backward/
);
pass("Backward calendar advancement rejected");

assert.throws(
  () => evaluate("2027-02-30"),
  /Invalid target simulation date/
);
pass("Invalid target date rejected");

assert.throws(
  () => evaluateOutrightCalendarAdvancement(
    universe, 9999, "2027-01-12"
  ),
  /Invalid human-controlled team/
);
pass("Invalid human franchise rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nOUTRIGHT CALENDAR ADVANCEMENT TESTS: PASS");
