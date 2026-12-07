import {
  evaluateHumanDFADecisions,
} from "../../src/lib/play-gm/evaluateHumanDFADecisions";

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


const mixed = structuredClone(universe);

mixed.dfaRecords!.push({
  ...structuredClone(mixed.dfaRecords![0]),
  id: "human-pending-dfa",
  playerId: 300,
  status: "pending",
  waiverStartDate: null,
  waiverDeadline: null,
  resolutionDeadline: "2027-01-14",
});

const before = structuredClone(mixed);

function pass(label: string) {
  console.log(label + ": PASS");
}

const result = evaluateHumanDFADecisions(mixed, 147);

assert.equal(result.summary.total, 2);
pass("Both human DFA decision types included");

assert.equal(result.summary.pendingDFAResolution, 1);
assert.equal(result.summary.pendingOutrightResolution, 1);
pass("Decision categories correctly counted");

assert.equal(result.decisions[0].playerId, 300);
assert.equal(result.decisions[0].actionType, "dfa-resolution");
pass("Earliest deadline prioritized");

assert.equal(
  result.decisions[0].actionDeadline,
  "2027-01-12"
);
assert.equal(
  result.decisions[0].latestWaiverPlacementDate,
  "2027-01-12"
);
assert.equal(
  result.decisions[0].resolutionDeadline,
  "2027-01-14"
);
pass("Waiver action and final resolution deadlines distinguished");

assert.equal(
  result.decisions[1].actionDeadline,
  result.decisions[1].resolutionDeadline
);
assert.equal(
  result.decisions[1].latestWaiverPlacementDate,
  null
);
pass("Cleared outright decision retains final deadline");


assert.equal(
  result.decisions[1].actionType,
  "outright-resolution"
);
pass("Outright decision correctly classified");

assert.ok(
  result.decisions.every(d => d.teamId === 147)
);
pass("AI organization decisions excluded");

const tomorrow = evaluateHumanDFADecisions(
  { ...mixed, currentDate: "2027-01-11" },
  147
);

assert.equal(tomorrow.summary.dueTomorrow, 1);
pass("Upcoming pending DFA deadline identified");

const due = evaluateHumanDFADecisions(
  { ...mixed, currentDate: "2027-01-12" },
  147
);

assert.equal(due.summary.dueToday, 1);
assert.equal(due.requiresImmediateAttention, true);
pass("Same-day pending DFA requires attention");

const overdue = evaluateHumanDFADecisions(
  { ...mixed, currentDate: "2027-01-13" },
  147
);

assert.equal(overdue.summary.overdue, 1);
assert.equal(overdue.requiresImmediateAttention, true);
pass("Overdue pending DFA identified");

const alternate = evaluateHumanDFADecisions(
  mixed, 111
);

assert.equal(alternate.summary.total, 1);
assert.equal(alternate.decisions[0].teamId, 111);
pass("Decision monitoring follows selected franchise");

const empty = evaluateHumanDFADecisions(
  { ...mixed, dfaRecords: [] },
  147
);

assert.equal(empty.summary.total, 0);
assert.equal(empty.requiresImmediateAttention, false);
pass("Empty decision queue supported");

assert.throws(
  () => evaluateHumanDFADecisions(mixed, 9999),
  /Invalid human-controlled team/
);
pass("Invalid franchise rejected");

assert.deepEqual(mixed, before);
pass("Original universe preserved");

console.log("\nHUMAN DFA DECISION MONITORING TESTS: PASS");
