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
  generateTradeCounteroffer,
} from "../../src/lib/play-gm/generateTradeCounteroffer";

const before = structuredClone(universe);
const proposalBefore = structuredClone(proposal);

const fair = generateTradeCounteroffer(
  universe, proposal, 147,
  values(20, 10, 30)
);

assert.equal(fair.status, "accepted");
assert.deepEqual(fair.proposal, proposal);

pass("Acceptable proposal requires no counteroffer");

const closeValues = values(20, 10, 28);

closeValues.set(5, valuation(5, 3));

const counter = generateTradeCounteroffer(
  universe, proposal, 147, closeValues
);

assert.equal(counter.status, "counteroffer");
assert.deepEqual(counter.addedPlayerIds, [5]);
assert.deepEqual(counter.proposal!.teamBPlayerIds, [4, 5]);
assert.equal(counter.evaluation.decision, "accept");

pass("AI requests additional player");

const removal = generateTradeCounteroffer(
  universe, proposal, 147,
  values(20, 10, 28)
);

assert.equal(removal.status, "counteroffer");
assert.deepEqual(removal.removedPlayerIds, [3]);
assert.deepEqual(removal.proposal!.teamAPlayerIds, [1]);

pass("AI removes player from its outgoing package");

assert.equal(
  counter.removedPlayerIds.length,
  0
);

pass("AI prefers smallest acceptable adjustment");

const poor = generateTradeCounteroffer(
  universe, proposal, 147,
  values(20, 10, 1)
);

assert.equal(poor.status, "rejected");
assert.equal(poor.proposal, null);

pass("Unreasonable proposal rejected");

const reverseValues = values(20, 10, 33);
reverseValues.set(2, valuation(2, 4));

const reverse = generateTradeCounteroffer(
  universe, proposal, 111, reverseValues
);

assert.equal(reverse.status, "counteroffer");
assert.deepEqual(reverse.addedPlayerIds, [2]);
assert.deepEqual(
  reverse.proposal!.teamAPlayerIds,
  [1, 3, 2]
);

pass("Counteroffers work from either team perspective");

const invalid = generateTradeCounteroffer(
  universe,
  { ...proposal, teamAPlayerIds: [4] },
  147,
  closeValues
);

assert.equal(invalid.status, "rejected");
assert.equal(invalid.proposal, null);

pass("Invalid proposal cannot produce counteroffer");

const incomplete = values(20, 10, 28);
incomplete.delete(3);

assert.equal(
  generateTradeCounteroffer(
    universe, proposal, 147, incomplete
  ).status,
  "rejected"
);

pass("Missing valuation data blocks counteroffer");

const blocked = structuredClone(universe);

blocked.players.find(p => p.id === 5)!
  .rosterStatus = "designated-for-assignment";

const alternative = generateTradeCounteroffer(
  blocked, proposal, 147, closeValues
);

assert.equal(alternative.status, "counteroffer");
assert.deepEqual(alternative.addedPlayerIds, []);
assert.deepEqual(alternative.removedPlayerIds, [3]);

pass("Unavailable players excluded from counteroffers");

assert.deepEqual(universe, before);
assert.deepEqual(proposal, proposalBefore);

pass("Original universe and proposal preserved");

console.log("TRADE COUNTEROFFER TESTS: PASS");
