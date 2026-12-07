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
  evaluateTradePlayerValue,
} from "../../src/lib/play-gm/evaluateTradePlayerValue";

import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";

const projections = new Map<number, PlayerWarProjection>([
  [1, {
    playerId: 1,
    projectedWar: 4,
    season: 2027,
  }],
]);

const historical = new Map<number, number>([
  [1, 6],
]);

const base = {
  ...universe.players[0],
  salaryMillions: 5,
};

function value(p: GMPlayer) {
  return evaluateTradePlayerValue(
    p,
    projections,
    historical
  );
}

function pass(label: string) {
  console.log(label + ": PASS");
}

const result = value(base);

assert.equal(result.projectedWar, 4);
assert.equal(result.annualMarketValueMillions, 32);
assert.equal(result.annualSurplusMillions, 27);
assert.equal(result.confidence, "high");

pass("Existing WAR valuation model reused");

const expensive = value({
  ...base,
  salaryMillions: 30,
});

assert.ok(result.tradeValue! > expensive.tradeValue!);
pass("Affordable contracts receive higher trade value");

const older = value({
  ...base,
  age: 35,
});

assert.ok(result.tradeValue! > older.tradeValue!);
pass("Age affects trade value");

const fallback = evaluateTradePlayerValue(
  base,
  new Map(),
  historical
);

assert.equal(fallback.projectedWar, 3);
assert.equal(fallback.confidence, "medium");

pass("Historical WAR fallback supported");

const prospect = {
  ...universe.players[2],
  age: 21,
  prospectProjectionScore: 80,
  prospectDevelopmentScore: 70,
};

const prospectResult = value(prospect);

assert.ok(prospectResult.tradeValue! > 0);
assert.equal(prospectResult.projectedWar, null);
assert.equal(prospectResult.prospectValue, 30);

pass("Prospects valued without MLB WAR");

const lesserProspect = value({
  ...prospect,
  prospectProjectionScore: 40,
  prospectDevelopmentScore: 30,
});

assert.ok(
  prospectResult.tradeValue! >
  lesserProspect.tradeValue!
);

pass("Higher-rated prospects receive higher value");

const unknown = value({
  ...base,
  salaryMillions: null,
  salaryType: "unknown",
});

assert.equal(unknown.annualSalaryMillions, null);
assert.equal(unknown.annualSurplusMillions, null);
assert.equal(unknown.confidence, "low");

pass("Unknown salary is not treated as zero");

const missing = value(universe.players[4]);

assert.equal(missing.tradeValue, null);
assert.equal(missing.confidence, "unavailable");

pass("Missing player data does not invent trade value");

const invalid = value({
  ...base,
  salaryMillions: -10,
});

assert.equal(invalid.annualSalaryMillions, null);
pass("Invalid salary excluded");

const before = structuredClone(base);

value(base);

assert.deepEqual(base, before);
pass("Original player data preserved");

console.log("TRADE PLAYER VALUATION TESTS: PASS");
