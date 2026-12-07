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

const before = structuredClone(universe);

function pass(label: string) {
  console.log(label + ": PASS");
}

function rejected(
  input: GMUniverse,
  offer: GMTradeProposal
) {
  assert.equal(
    evaluateTradeEligibility(input, offer).eligible,
    false
  );
}

const valid = evaluateTradeEligibility(universe, proposal);

assert.equal(valid.eligible, true);
assert.equal(valid.teamAFortyManAfter, 2);
assert.equal(valid.teamBFortyManAfter, 1);
pass("Multi-player trade approved");

rejected(universe, { ...proposal, teamBId: 147 });
pass("Self-trade rejected");

rejected(universe, { ...proposal, teamBId: 999 });
pass("Unknown organization rejected");

rejected(universe, { ...proposal, teamAPlayerIds: [] });
pass("Empty player package rejected");

rejected(universe, { ...proposal, teamAPlayerIds: [1, 1] });
pass("Duplicate player rejected");

rejected(universe, { ...proposal, teamAPlayerIds: [999] });
pass("Unknown player rejected");

rejected(universe, { ...proposal, teamAPlayerIds: [4] });
pass("Incorrect player ownership rejected");

const dfa = structuredClone(universe);
dfa.players[0].rosterStatus = "designated-for-assignment";
dfa.players[0].onFortyMan = false;
rejected(dfa, proposal);
pass("DFA player blocked from standard trade");

const freeAgent = structuredClone(universe);
freeAgent.players[0].rosterStatus = "free-agent";
freeAgent.players[0].organizationId = null;
rejected(freeAgent, proposal);
pass("Free agent cannot be traded");

const full = structuredClone(universe);

for (let id = 100; id < 139; id++) {
  full.players.push(player(id, 111));
  full.teams[1].playerIds.push(id);
}

rejected(full, {
  ...proposal,
  teamAPlayerIds: [1, 2],
  teamBPlayerIds: [4],
});
pass("Trade exceeding 40-man limit rejected");

assert.equal(
  evaluateTradeEligibility(full, proposal).eligible,
  true
);
pass("Trade preserving 40-man capacity approved");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("\nTRADE ELIGIBILITY TESTS: PASS");
