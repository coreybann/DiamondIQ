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


import { executeTrade } from "../../src/lib/play-gm/executeTrade";
import { calculateDFADeadline } from "../../src/lib/play-gm/calculateDFADeadline";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";

function check(label: string) {
  console.log(`${label}: PASS`);
}

const mlbTeamIds = [
  108, 109, 110, 111, 112, 113,
  114, 115, 116, 117, 118, 119,
  120, 121, 133, 134, 135, 136,
  137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

for (const id of mlbTeamIds) {
  if (!universe.teams.some(t => t.id === id)) {
    universe.teams.push({
      id,
      name: `Test Team ${id}`,
      abbreviation: `T${id}`,
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    });
  }
}

assert.equal(universe.teams.length, 30);

const record: GMDFARecord = {
  id: "dfa-trade-test",
  playerId: 1,
  teamId: 147,
  designationDate: universe.currentDate,
  resolutionDeadline: calculateDFADeadline(
    universe.currentDate
  ),
  status: "pending",
  waiverStartDate: null,
  waiverDeadline: null,
  resolvedDate: null,
  acquiringTeamId: null,
  salaryMillionsAtDesignation: 2,
};

const dfa: GMUniverse = {
  ...structuredClone(universe),
  dfaRecords: [record],
  players: universe.players.map(p =>
    p.id === 1
      ? {
          ...p,
          rosterStatus: "designated-for-assignment",
          onFortyMan: false,
          onActiveRoster: false,
        }
      : p
  ),
};

const offer: GMTradeProposal = {
  teamAId: 147,
  teamBId: 111,
  teamAPlayerIds: [1],
  teamBPlayerIds: [4],
};

const original = structuredClone(dfa);

const eligible = evaluateTradeEligibility(dfa, offer);

assert.equal(eligible.eligible, true);
check("Pending DFA player eligible for trade");

assert.equal(
  eligible.teamBFortyManAfter,
  dfa.players.filter(
    p => p.organizationId === 111 && p.onFortyMan
  ).length
);

check("Acquiring organization reserves DFA 40-man spot");

const completed = executeTrade(dfa, offer);
const acquired = completed.players.find(p => p.id === 1)!;

assert.equal(acquired.organizationId, 111);
assert.equal(acquired.onFortyMan, true);
assert.equal(acquired.onActiveRoster, false);
assert.equal(acquired.rosterStatus, "40-man");
assert.equal(acquired.salaryMillions, 2);

check("DFA player transferred with contract and roster protection");

assert.equal(completed.dfaRecords![0].status, "traded");
assert.equal(completed.dfaRecords![0].acquiringTeamId, 111);
assert.equal(
  completed.dfaRecords![0].resolvedDate,
  dfa.currentDate
);

check("DFA record correctly resolved");

assert.equal(
  completed.transactions.at(-1)?.type,
  "trade"
);

check("DFA trade recorded in transaction history");

for (const status of [
  "on-waivers",
  "on-release-waivers",
  "cleared-waivers",
] as const) {
  const blocked: GMUniverse = {
    ...dfa,
    dfaRecords: [{ ...record, status }],
  };

  assert.equal(
    evaluateTradeEligibility(blocked, offer).eligible,
    false
  );

  check(`DFA status ${status} protected`);
}

assert.equal(
  evaluateTradeEligibility(
    {
      ...dfa,
      currentDate: record.resolutionDeadline,
    },
    offer
  ).eligible,
  true
);

check("DFA trade permitted on resolution deadline");

assert.equal(
  evaluateTradeEligibility(
    {
      ...dfa,
      currentDate: "2026-12-10",
    },
    offer
  ).eligible,
  false
);

check("Expired DFA trade rejected");

assert.equal(
  evaluateTradeEligibility(
    { ...dfa, dfaRecords: [] },
    offer
  ).eligible,
  false
);

check("DFA player without valid record rejected");

assert.equal(
  evaluateTradeEligibility(
    { ...dfa, dfaRecords: [record, record] },
    offer
  ).eligible,
  false
);

check("Duplicate DFA records rejected");

const extra = Array.from(
  { length: 40 },
  (_, i) => player(1000 + i, 111)
);

const full: GMUniverse = {
  ...dfa,
  players: [...dfa.players, ...extra],
  teams: dfa.teams.map(t =>
    t.id === 111
      ? {
          ...t,
          playerIds: [
            ...t.playerIds,
            ...extra.map(p => p.id),
          ],
        }
      : t
  ),
};

assert.equal(
  evaluateTradeEligibility(full, offer).eligible,
  false
);

check("DFA trade exceeding receiving roster limit rejected");

assert.deepEqual(dfa, original);

check("Original universe preserved");

console.log("DFA TRADE TESTS: PASS");
