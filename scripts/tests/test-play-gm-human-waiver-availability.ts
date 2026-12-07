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


function evaluate(date: string, input = mixed) {
  return evaluateHumanDFADecisions(
    { ...input, currentDate: date },
    147
  );
}

const available = evaluate("2027-01-10");

assert.equal(
  available.decisions[0].waiverPlacementAvailable,
  true
);
assert.equal(
  available.decisions[0].waiverPlacementStatus,
  "available"
);
pass("Waiver placement available before deadline");

const deadline = evaluate("2027-01-12");

assert.equal(
  deadline.decisions[0].waiverPlacementAvailable,
  true
);
pass("Waiver placement available on final permissible day");

const expired = evaluate("2027-01-13");

assert.equal(
  expired.decisions[0].waiverPlacementAvailable,
  false
);
assert.equal(
  expired.decisions[0].waiverPlacementStatus,
  "deadline-passed"
);
pass("Expired waiver placement correctly identified");

assert.equal(
  expired.decisions[0].requiresAlternativeResolution,
  true
);
assert.equal(
  expired.summary.requiresAlternativeResolution,
  1
);
pass("Alternative resolution requirement identified");

assert.equal(
  expired.decisions[0].resolutionDeadline,
  "2027-01-14"
);
pass("Final DFA resolution deadline preserved");

const insufficient = structuredClone(mixed);

const record = insufficient.dfaRecords!.find(
  r => r.id === "human-pending-dfa"
)!;

record.designationDate = "2027-01-10";
record.resolutionDeadline = "2027-01-11";

const impossible = evaluate(
  "2027-01-10",
  insufficient
);

assert.equal(
  impossible.decisions[0].waiverPlacementStatus,
  "insufficient-time"
);
assert.equal(
  impossible.decisions[0].requiresAlternativeResolution,
  true
);
pass("Insufficient waiver window flagged");

const outright = available.decisions.find(
  d => d.actionType === "outright-resolution"
)!;

assert.equal(
  outright.waiverPlacementStatus,
  "not-applicable"
);
assert.equal(
  outright.requiresAlternativeResolution,
  false
);
pass("Cleared outright decisions correctly excluded");

assert.equal(
  available.summary.waiverPlacementAvailable,
  1
);
pass("Available waiver actions correctly counted");

assert.equal(
  expired.requiresImmediateAttention,
  true
);
pass("Expired placement requires immediate attention");

assert.deepEqual(mixed, before);
pass("Original universe preserved");

console.log("\nHUMAN WAIVER AVAILABILITY TESTS: PASS");
