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
  calculateDFADeadline,
} from "../../src/lib/play-gm/calculateDFADeadline";

import {
  runDailyTradeRound,
} from "../../src/lib/play-gm/runDailyTradeRound";

import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";

import type {
  GMDFARecord,
} from "../../src/lib/play-gm/dfaTypes";

const dfa = structuredClone(league);

dfa.currentDate = "2026-11-17";

const designated = dfa.players.find(p => p.id === 101)!;

designated.rosterStatus = "designated-for-assignment";
designated.onFortyMan = false;
designated.onActiveRoster = false;

const record: GMDFARecord = {
  id: "ai-dfa-trade",
  playerId: 101,
  teamId: 121,
  designationDate: dfa.currentDate,
  resolutionDeadline: calculateDFADeadline(dfa.currentDate),
  status: "pending",
  waiverStartDate: null,
  waiverDeadline: null,
  resolvedDate: null,
  acquiringTeamId: null,
  salaryMillionsAtDesignation: 2,
};

dfa.dfaRecords = [record];


import {
  processFranchiseDay,
  type FranchiseDayInputs,
} from "../../src/lib/play-gm/advanceFranchiseDay";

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

const inputs: FranchiseDayInputs = {
  humanTeamId: 147,
  regularSeasonOpeningDate: "2026-03-26",
  championshipSeasonStartDates: ["2026-03-26"],
  valuations: [],
  projections,
  historicalWarByPlayer: new Map(),
  protections: new Map(),
};

const before = structuredClone(dfa);

const result = processFranchiseDay(dfa, inputs);

assert.equal(
  result.preWaiverTradeRound.summary.completed,
  1
);

pass("AI DFA trade executed before waiver placement");

assert.equal(
  result.universe.dfaRecords![0].status,
  "traded"
);

pass("Waiver processing preserves completed DFA trade");

assert.equal(
  result.universe.players.find(p => p.id === 101)!
    .organizationId,
  119
);

pass("DFA acquisition survives full daily processing");

assert.equal(result.advanced, true);
assert.equal(result.currentDate, "2026-11-18");

pass("Franchise calendar advances after DFA trade");

assert.equal(result.tradesCompleted, 1);

pass("Daily trade summary includes pre-waiver trade");

assert.equal(
  result.transactionsCreated,
  result.universe.transactions.length -
    dfa.transactions.length
);

pass("Daily transaction summary includes all transactions");

assert.equal(
  result.universe.transactions.filter(
    t => t.type === "trade"
  ).length,
  1
);

pass("No duplicate trade during daily processing");

const ordinary = structuredClone(league);
ordinary.currentDate = "2026-11-16";

const preWaiver = runDailyTradeRound(
  ordinary, 147, projections, new Map(), true
);

assert.equal(preWaiver.summary.completed, 0);

pass("Pre-waiver round excludes ordinary scheduled trades");

assert.deepEqual(dfa, before);

pass("Full daily processing preserves original universe");

console.log("FRANCHISE TRADE INTEGRATION TESTS: PASS");
