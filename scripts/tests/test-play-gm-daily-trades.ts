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


import {
  runAITradeRound,
} from "../../src/lib/play-gm/runAITradeRound";

const league = structuredClone(universe);

function addPlayer(
  id: number,
  teamId: number,
  position: string
) {
  league.players.push({
    ...player(id, teamId),
    position,
  });

  const team = league.teams.find(t => t.id === teamId)!;

  team.playerIds.push(id);
  team.payrollMillions += 2;
}

// Both organizations have surplus at one position
// and a shortage at the other.
addPlayer(101, 121, "C");
addPlayer(102, 121, "C");
addPlayer(103, 121, "C");

addPlayer(201, 119, "SP");
addPlayer(202, 119, "SP");
addPlayer(203, 119, "SP");
addPlayer(204, 119, "SP");
addPlayer(205, 119, "SP");
addPlayer(206, 119, "SP");

const market = new Map<number, GMTradePlayerValue>([
  [101, valuation(101, 20)],
  [201, valuation(201, 20)],
]);


import {
  runDailyTradeRound,
} from "../../src/lib/play-gm/runDailyTradeRound";

import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";

const projections = new Map<number, PlayerWarProjection>([
  [101, {
    playerId: 101,
    projectedWar: 2,
    season: 2027,
  }],
  [201, {
    playerId: 201,
    projectedWar: 2,
    season: 2027,
  }],
]);

const historical = new Map<number, number>();

const scheduled: GMUniverse = {
  ...league,
  currentDate: "2026-11-16",
};

const before = structuredClone(scheduled);

const round = runDailyTradeRound(
  scheduled, 147, projections, historical
);

assert.equal(round.summary.scheduled, true);
assert.equal(round.summary.valuedPlayers, 2);
assert.equal(round.summary.completed, 1);

pass("Scheduled daily AI trade executed");

assert.equal(
  round.universe.transactions[0].date,
  scheduled.currentDate
);

pass("Trade recorded on correct franchise date");

const repeated = runDailyTradeRound(
  round.universe, 147, projections, historical
);

assert.equal(repeated.summary.completed, 0);

pass("Repeated processing prevents additional daily trades");

const unscheduled = runDailyTradeRound(
  {
    ...league,
    currentDate: "2026-11-17",
  },
  147, projections, historical
);

assert.equal(unscheduled.summary.scheduled, false);
assert.equal(unscheduled.summary.completed, 0);

pass("Unscheduled trade day skipped");

const deadline = runDailyTradeRound(
  {
    ...league,
    currentDate: "2027-07-20",
  },
  147, projections, historical
);

assert.equal(deadline.summary.scheduled, true);
assert.equal(deadline.summary.completed, 1);

pass("Trade deadline activity increased");

const closed = runDailyTradeRound(
  {
    ...league,
    currentDate: "2027-08-16",
  },
  147, projections, historical
);

assert.equal(closed.summary.tradesAllowed, false);
assert.equal(closed.summary.completed, 0);

pass("Closed trade period respected");

const offered = submitTradeProposal(
  league, 147, proposal,
  values(20, 10, 30)
);

const expired = runDailyTradeRound(
  {
    ...offered,
    currentDate: "2026-11-16",
  },
  147, new Map(), new Map()
);

assert.equal(expired.summary.expiredNegotiations, 1);

assert.equal(
  expired.universe.tradeNegotiations![0].status,
  "withdrawn"
);

assert.match(
  expired.universe.tradeNegotiations![0].reason,
  /expired/
);

pass("Outdated trade negotiations automatically expired");

const sameDay = runDailyTradeRound(
  offered, 147, new Map(), new Map()
);

assert.equal(sameDay.summary.expiredNegotiations, 0);

assert.equal(
  sameDay.universe.tradeNegotiations![0].status,
  "accepted"
);

pass("Current-day negotiation preserved");

const missing = runDailyTradeRound(
  scheduled, 147, new Map(), new Map()
);

assert.equal(missing.summary.completed, 0);

pass("Missing player data safely skips AI trades");

assert.deepEqual(scheduled, before);

pass("Original universe preserved");

console.log("DAILY TRADE INTEGRATION TESTS: PASS");
