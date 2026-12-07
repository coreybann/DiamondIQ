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
const evaluated: number[] = [];

function provider(
  _universe: GMUniverse,
  playerId: number
): never {
  evaluated.push(playerId);
  throw new Error("Synthetic context unavailable.");
}

function pass(message: string) {
  console.log(message + ": PASS");
}

const result = runLeagueOutrightResolutionRound(
  universe,
  provider,
  new Map(),
  new Map(),
  147
);

assert.equal(result.summary.awaitingGMAction, 1);
pass("Human GM action required");

assert.equal(
  result.results.find(r => r.playerId === 100)?.status,
  "awaiting-gm-action"
);
pass("Human DFA record protected");

assert.deepEqual(evaluated, [200]);
pass("Only AI organization enters decision pipeline");

assert.equal(result.summary.executionErrors, 1);
pass("AI decision failure safely isolated");

assert.equal(result.summary.executed, 0);
assert.deepEqual(result.universe, before);
pass("Protected transaction leaves universe unchanged");

evaluated.length = 0;

const reversed = runLeagueOutrightResolutionRound(
  universe,
  provider,
  new Map(),
  new Map(),
  111
);

assert.deepEqual(evaluated, [100]);
assert.equal(
  reversed.results.find(r => r.playerId === 200)?.status,
  "awaiting-gm-action"
);
pass("Protection follows selected franchise");

const expired = runLeagueOutrightResolutionRound(
  { ...universe, currentDate: "2027-01-15" },
  provider,
  new Map(),
  new Map(),
  147
);

assert.equal(expired.summary.deadlineExpired, 2);
assert.equal(expired.summary.awaitingGMAction, 0);
pass("Human GM protection does not bypass deadlines");

assert.throws(
  () => runLeagueOutrightResolutionRound(
    universe,
    provider,
    new Map(),
    new Map(),
    9999
  ),
  /Invalid human-controlled team/
);
pass("Unknown human franchise rejected");

evaluated.length = 0;

const unrestricted = runLeagueOutrightResolutionRound(
  universe,
  provider
);

assert.equal(evaluated.length, 2);
assert.equal(unrestricted.summary.awaitingGMAction, 0);
pass("Existing callers remain compatible");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nHUMAN GM OUTRIGHT PROTECTION TESTS: PASS");
