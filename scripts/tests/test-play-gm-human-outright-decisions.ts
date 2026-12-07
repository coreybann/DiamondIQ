import {
  evaluateHumanOutrightDecisions,
} from "../../src/lib/play-gm/evaluateHumanOutrightDecisions";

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

const pending = evaluateHumanOutrightDecisions(
  universe, 147
);

assert.equal(pending.summary.total, 1);
assert.equal(pending.decisions[0].playerId, 100);
pass("Only human organization decisions included");

assert.equal(pending.decisions[0].daysRemaining, 4);
assert.equal(pending.summary.pending, 1);
assert.equal(pending.requiresImmediateAttention, false);
pass("Future deadline correctly calculated");

const tomorrow = evaluateHumanOutrightDecisions(
  { ...universe, currentDate: "2027-01-13" },
  147
);

assert.equal(tomorrow.summary.dueTomorrow, 1);
pass("Tomorrow deadline identified");

const today = evaluateHumanOutrightDecisions(
  { ...universe, currentDate: "2027-01-14" },
  147
);

assert.equal(today.summary.dueToday, 1);
assert.equal(today.requiresImmediateAttention, true);
pass("Same-day deadline requires attention");

const overdue = evaluateHumanOutrightDecisions(
  { ...universe, currentDate: "2027-01-15" },
  147
);

assert.equal(overdue.summary.overdue, 1);
assert.equal(overdue.decisions[0].daysRemaining, -1);
assert.equal(overdue.requiresImmediateAttention, true);
pass("Overdue decision correctly identified");

const alternate = evaluateHumanOutrightDecisions(
  universe, 111
);

assert.equal(alternate.decisions[0].playerId, 200);
pass("Decision monitoring follows selected franchise");

const empty = evaluateHumanOutrightDecisions(
  { ...universe, dfaRecords: [] },
  147
);

assert.equal(empty.summary.total, 0);
assert.equal(empty.requiresImmediateAttention, false);
pass("Empty decision queue supported");

assert.throws(
  () => evaluateHumanOutrightDecisions(universe, 9999),
  /Invalid human-controlled team/
);
pass("Invalid franchise rejected");

assert.throws(
  () => evaluateHumanOutrightDecisions(
    { ...universe, currentDate: "2027-02-30" },
    147
  ),
  /Invalid DFA calendar date/
);
pass("Invalid calendar date rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nHUMAN OUTRIGHT DECISION MONITORING TESTS: PASS");
