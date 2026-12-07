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
  evaluateTradePackage,
} from "../../src/lib/play-gm/evaluateTradePackage";

import type {
  GMTradePlayerValue,
} from "../../src/lib/play-gm/evaluateTradePlayerValue";

function valuation(
  playerId: number,
  tradeValue: number
): GMTradePlayerValue {
  return {
    playerId,
    projectedWar: 2,
    annualMarketValueMillions: 16,
    annualSalaryMillions: 2,
    annualSurplusMillions: 14,
    prospectValue: 0,
    ageMultiplier: 1,
    tradeValue,
    confidence: "high",
  };
}

function values(
  first: number,
  prospect: number,
  second: number
) {
  return new Map<number, GMTradePlayerValue>([
    [1, valuation(1, first)],
    [3, valuation(3, prospect)],
    [4, valuation(4, second)],
  ]);
}

function pass(label: string) {
  console.log(label + ": PASS");
}


import {
  submitTradeProposal,
  acceptTradeNegotiation,
  withdrawTradeNegotiation,
  reviseTradeNegotiation,
} from "../../src/lib/play-gm/manageTradeNegotiation";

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

const before = structuredClone(universe);

const offered = submitTradeProposal(
  universe, 147, proposal,
  values(20, 10, 30)
);

const negotiation = offered.tradeNegotiations![0];

assert.equal(negotiation.status, "accepted");
assert.equal(offered.transactions.length, 0);
assert.deepEqual(offered.players, universe.players);

pass("AI approval stored without executing trade");

assert.throws(
  () => submitTradeProposal(
    offered, 147, proposal,
    values(20, 10, 30)
  ),
  /active negotiation/
);

pass("Duplicate active negotiation prevented");

const restored = JSON.parse(
  JSON.stringify(offered)
) as GMUniverse;

const completed = acceptTradeNegotiation(
  restored, 147, negotiation.id
);

assert.equal(
  completed.tradeNegotiations![0].status,
  "completed"
);

assert.equal(completed.transactions.length, 1);

assert.equal(
  completed.tradeNegotiations![0].completedTransactionId,
  completed.transactions[0].id
);

assert.equal(
  completed.players.find(p => p.id === 1)!.organizationId,
  111
);

pass("Saved negotiation restored and executed");

assert.throws(
  () => acceptTradeNegotiation(
    completed, 147, negotiation.id
  ),
  /no longer active/
);

pass("Completed trade cannot execute twice");

assert.throws(
  () => acceptTradeNegotiation(
    offered, 111, negotiation.id
  ),
  /Unauthorized/
);

pass("Other organization cannot accept human offer");

const counterValues = values(20, 10, 33);
counterValues.set(2, valuation(2, 4));

const countered = submitTradeProposal(
  universe, 147, proposal,
  counterValues
);

const counter = countered.tradeNegotiations![0];

assert.equal(counter.status, "counteroffer");

assert.deepEqual(
  counter.currentProposal.teamAPlayerIds,
  [1, 3, 2]
);

pass("AI counteroffer stored");

const counterAccepted = acceptTradeNegotiation(
  countered, 147, counter.id
);

assert.equal(
  counterAccepted.players.find(p => p.id === 2)!
    .organizationId,
  111
);

pass("Human accepts revised AI package");

const withdrawn = withdrawTradeNegotiation(
  countered, 147, counter.id
);

assert.equal(
  withdrawn.tradeNegotiations![0].status,
  "withdrawn"
);

assert.equal(withdrawn.transactions.length, 0);

pass("Human can withdraw counteroffer");

const revised = reviseTradeNegotiation(
  countered,
  147,
  counter.id,
  counter.currentProposal,
  counterValues
);

assert.equal(
  revised.tradeNegotiations![0].status,
  "withdrawn"
);

assert.equal(
  revised.tradeNegotiations![1].status,
  "accepted"
);

pass("Human can submit revised package");

const rejected = submitTradeProposal(
  universe, 147, proposal,
  values(1, 1, 100)
);

assert.equal(
  rejected.tradeNegotiations![0].status,
  "rejected"
);

pass("Rejected proposal recorded");

assert.throws(
  () => acceptTradeNegotiation(
    {
      ...offered,
      currentDate: "2026-11-15",
    },
    147,
    negotiation.id
  ),
  /expired/
);

pass("Stale trade approval cannot execute");

const changed = structuredClone(offered);

changed.players.find(p => p.id === 1)!
  .rosterStatus = "designated-for-assignment";

assert.throws(
  () => acceptTradeNegotiation(
    changed, 147, negotiation.id
  ),
  /Missing or duplicate unresolved DFA record/
);

pass("Trade eligibility rechecked before execution");

assert.deepEqual(universe, before);

pass("Original universe preserved");

console.log("TRADE NEGOTIATION TESTS: PASS");
