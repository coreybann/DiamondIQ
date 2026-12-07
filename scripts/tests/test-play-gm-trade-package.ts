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

const before = structuredClone(universe);

const fair = evaluateTradePackage(
  universe, proposal, 147,
  values(20, 10, 30)
);

assert.equal(fair.decision, "accept");
assert.equal(fair.incomingValue, 30);
assert.equal(fair.outgoingValue, 30);
assert.equal(fair.netValue, 0);

pass("Fair multi-player trade accepted");

const favorable = evaluateTradePackage(
  universe, proposal, 147,
  values(20, 10, 40)
);

assert.equal(favorable.decision, "accept");
pass("Favorable trade accepted");

const close = evaluateTradePackage(
  universe, proposal, 147,
  values(20, 10, 28)
);

assert.equal(close.decision, "negotiate");
pass("Close trade enters negotiation");

const poor = evaluateTradePackage(
  universe, proposal, 147,
  values(20, 10, 10)
);

assert.equal(poor.decision, "reject");
pass("Unfavorable trade rejected");

const opposite = evaluateTradePackage(
  universe, proposal, 111,
  values(20, 10, 40)
);

assert.equal(opposite.decision, "reject");
pass("Each organization evaluates independently");

const missing = values(20, 10, 30);
missing.delete(3);

const incomplete = evaluateTradePackage(
  universe, proposal, 147, missing
);

assert.equal(incomplete.decision, "reject");
assert.deepEqual(incomplete.missingPlayerIds, [3]);

pass("Incomplete valuation data blocks AI acceptance");

const positional = structuredClone(universe);

positional.players.find(p => p.id === 4)!
  .position = "C";

const need = evaluateTradePackage(
  positional, proposal, 147,
  values(20, 10, 29)
);

assert.equal(need.positionalAdjustment, 2);
assert.equal(need.decision, "accept");

pass("Organizational positional needs affect decisions");

const budget = structuredClone(universe);

budget.teams[0].payrollBudgetMillions = 7;

budget.players.find(p => p.id === 4)!
  .salaryMillions = 10;

const unaffordable = evaluateTradePackage(
  budget, proposal, 147,
  values(20, 10, 50)
);

assert.equal(unaffordable.decision, "reject");
assert.equal(unaffordable.payrollChangeMillions, 6);
assert.match(unaffordable.reason, /payroll/);

pass("Unaffordable trade rejected");

const unknown = structuredClone(universe);

unknown.players.find(p => p.id === 4)!
  .salaryMillions = null;

const uncertain = evaluateTradePackage(
  unknown, proposal, 147,
  values(20, 10, 30)
);

assert.equal(uncertain.payrollChangeMillions, null);
pass("Unknown payroll impact remains unknown");

const invalid = evaluateTradePackage(
  universe,
  { ...proposal, teamAPlayerIds: [4] },
  147,
  values(20, 10, 30)
);

assert.equal(invalid.decision, "reject");
pass("Invalid trade cannot receive AI approval");

assert.throws(
  () => evaluateTradePackage(
    universe, proposal, 999,
    values(20, 10, 30)
  ),
  /not involved/
);

pass("Uninvolved organization rejected");

assert.deepEqual(universe, before);
pass("Trade evaluation preserves original universe");

console.log("TRADE PACKAGE EVALUATION TESTS: PASS");
