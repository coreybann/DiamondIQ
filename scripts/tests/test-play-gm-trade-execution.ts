import assert from "node:assert/strict";
import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMTradeProposal,
} from "../../src/lib/play-gm/tradeTypes";
import {
  evaluateTradeEligibility,
} from "../../src/lib/play-gm/evaluateTradeEligibility";

function player(
  id: number,
  organizationId: number,
  onFortyMan = true
): GMPlayer {
  return {
    id,
    name: `Player ${id}`,
    age: 25,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus: onFortyMan ? "40-man" : "minor-league",
    onFortyMan,
    onActiveRoster: false,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };
}

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-14",
  currentDate: "2026-11-14",
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [1, 2, 3],
      payrollMillions: 6,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [4, 5],
      payrollMillions: 4,
      payrollKnown: true,
    },
  ],
  players: [
    player(1, 147),
    player(2, 147),
    player(3, 147, false),
    player(4, 111),
    player(5, 111, false),
  ],
  transactions: [],
};

const proposal: GMTradeProposal = {
  teamAId: 147,
  teamBId: 111,
  teamAPlayerIds: [1, 3],
  teamBPlayerIds: [4],
};


import {
  executeTrade,
} from "../../src/lib/play-gm/executeTrade";

const mlbIds = [
  108, 109, 110, 111, 112, 113, 114, 115,
  116, 117, 118, 119, 120, 121, 133, 134,
  135, 136, 137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

for (const id of mlbIds) {
  if (!universe.teams.some(t => t.id === id)) {
    universe.teams.push({
      id,
      name: `Team ${id}`,
      abbreviation: `T${id}`,
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    });
  }
}

function pass(label: string) {
  console.log(label + ": PASS");
}

const before = structuredClone(universe);
const traded = executeTrade(universe, proposal);

assert.equal(traded.players.find(p => p.id === 1)!
  .organizationId, 111);

assert.equal(traded.players.find(p => p.id === 3)!
  .organizationId, 111);

assert.equal(traded.players.find(p => p.id === 4)!
  .organizationId, 147);

pass("Multi-player ownership transferred");

assert.deepEqual(
  traded.teams.find(t => t.id === 147)!.playerIds,
  [2, 4]
);

assert.deepEqual(
  traded.teams.find(t => t.id === 111)!.playerIds,
  [5, 1, 3]
);

pass("Organization roster membership updated");

assert.equal(
  traded.players.find(p => p.id === 3)!.rosterStatus,
  "minor-league"
);

pass("Prospect roster status preserved");

for (const id of [1, 3, 4]) {
  const original = universe.players.find(p => p.id === id)!;
  const updated = traded.players.find(p => p.id === id)!;

  assert.equal(updated.salaryMillions, original.salaryMillions);
  assert.equal(updated.salaryType, original.salaryType);
  assert.equal(updated.contractStatus, original.contractStatus);
  assert.equal(updated.onFortyMan, original.onFortyMan);
}

pass("Contracts and 40-man status preserved");

assert.equal(
  traded.teams.find(t => t.id === 147)!.payrollMillions,
  4
);

assert.equal(
  traded.teams.find(t => t.id === 111)!.payrollMillions,
  6
);

pass("Known payroll transferred between organizations");

assert.equal(
  traded.teams.reduce((sum, t) => sum + t.payrollMillions, 0),
  universe.teams.reduce((sum, t) => sum + t.payrollMillions, 0)
);

pass("Total league payroll preserved");

assert.equal(traded.transactions.length, 1);
assert.equal(traded.transactions[0].type, "trade");
assert.deepEqual(traded.transactions[0].playerIds, [1, 3, 4]);
assert.equal(traded.transactions[0].date, universe.currentDate);

pass("Trade transaction recorded");

assert.equal(traded.players.length, universe.players.length);
assert.equal(traded.teams.length, 30);

pass("League player and organization counts preserved");

const unknown = structuredClone(universe);

unknown.players.find(p => p.id === 1)!.salaryMillions = null;
unknown.players.find(p => p.id === 1)!.salaryType = "unknown";

const uncertain = executeTrade(unknown, proposal);

assert.equal(
  uncertain.teams.find(t => t.id === 147)!.payrollKnown,
  false
);

assert.equal(
  uncertain.teams.find(t => t.id === 111)!.payrollKnown,
  false
);

pass("Unknown salaries preserve payroll uncertainty");

assert.throws(
  () => executeTrade(traded, proposal),
  /ownership/
);

pass("Duplicate trade execution prevented");

assert.throws(
  () => executeTrade(universe, {
    ...proposal,
    teamBId: 147,
  }),
  /cannot trade with itself/
);

pass("Invalid trade execution rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\\nTRADE EXECUTION TESTS: PASS");
