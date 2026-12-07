import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMBattingLineup,
} from "../../src/lib/play-gm/teamLineupTypes";

import {
  GM_LINEUP_POSITIONS,
  validateBattingLineup,
} from "../../src/lib/play-gm/validateBattingLineup";

const players: GMPlayer[] =
  GM_LINEUP_POSITIONS.map((position, index) => ({
    id: index + 100,
    name: `Test Player ${index + 1}`,
    age: 27,
    position,
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "active",
    onFortyMan: true,
    onActiveRoster: true,
    salaryMillions: 1,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  }));

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-04-01",
  season: 2027,
  players,
  transactions: [],
  teams: Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    name: `Test Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: index === 0
      ? players.map(player => player.id)
      : [],
    payrollMillions: 100,
    payrollKnown: true,
  })),
};

const lineup: GMBattingLineup = {
  opponentHand: "R",
  slots: players.map((player, index) => ({
    battingOrder: index + 1,
    playerId: player.id,
    defensivePosition: GM_LINEUP_POSITIONS[index],
  })),
};

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function rejectLineup(
  label: string,
  modify: (copy: GMBattingLineup) => void
) {
  const copy = structuredClone(lineup);
  modify(copy);

  assert.throws(() =>
    validateBattingLineup(universe, 1, copy)
  );

  pass(label);
}

function rejectPlayer(
  label: string,
  modify: (player: GMPlayer) => void
) {
  const copy = structuredClone(universe);
  modify(copy.players[0]);

  assert.throws(() =>
    validateBattingLineup(copy, 1, lineup)
  );

  pass(label);
}

assert.doesNotThrow(() =>
  validateBattingLineup(universe, 1, lineup)
);
pass("Valid nine-player lineup accepted");

assert.doesNotThrow(() =>
  validateBattingLineup(universe, 1, {
    ...lineup,
    opponentHand: "L",
  })
);
pass("Left-handed opponent lineup accepted");

const snapshot = structuredClone(universe);
const lineupSnapshot = structuredClone(lineup);

validateBattingLineup(universe, 1, lineup);

assert.deepEqual(universe, snapshot);
assert.deepEqual(lineup, lineupSnapshot);
pass("Validation preserves original data");

rejectLineup("Incomplete lineup rejected", copy => {
  copy.slots.pop();
});

rejectLineup("Oversized lineup rejected", copy => {
  copy.slots.push({ ...copy.slots[0] });
});

rejectLineup("Duplicate player rejected", copy => {
  copy.slots[1].playerId = copy.slots[0].playerId;
});

rejectLineup("Duplicate batting order rejected", copy => {
  copy.slots[1].battingOrder = 1;
});

rejectLineup("Invalid batting order rejected", copy => {
  copy.slots[0].battingOrder = 10;
});

rejectLineup("Fractional batting order rejected", copy => {
  copy.slots[0].battingOrder = 1.5;
});

rejectLineup("Duplicate defensive position rejected", copy => {
  copy.slots[1].defensivePosition = "C";
});

rejectLineup("Unknown player rejected", copy => {
  copy.slots[0].playerId = 9999;
});

rejectPlayer("Other organization player rejected", player => {
  player.organizationId = 2;
});

rejectPlayer("Free agent rejected", player => {
  player.organizationId = null;
  player.rosterStatus = "free-agent";
});

rejectPlayer("Injured player rejected", player => {
  player.rosterStatus = "injured";
});

rejectPlayer("DFA player rejected", player => {
  player.rosterStatus = "designated-for-assignment";
});

rejectPlayer("Minor league player rejected", player => {
  player.rosterStatus = "minor-league";
});

rejectPlayer("Inactive player rejected", player => {
  player.onActiveRoster = false;
});

rejectPlayer("Non-40-man player rejected", player => {
  player.onFortyMan = false;
});

rejectPlayer("Standard pitcher assignment rejected", player => {
  player.position = "SP";
});

const inconsistent = structuredClone(universe);
inconsistent.teams[0].playerIds.shift();

assert.throws(() =>
  validateBattingLineup(inconsistent, 1, lineup)
);
pass("Inconsistent organization membership rejected");

assert.throws(() =>
  validateBattingLineup(universe, 999, lineup)
);
pass("Unknown organization rejected");

const reordered = structuredClone(lineup);
reordered.slots.reverse();

assert.doesNotThrow(() =>
  validateBattingLineup(universe, 1, reordered)
);
pass("Explicit batting order independent of array order");

console.log();
console.log(`BATTING LINEUP VALIDATION: ${passed}/22 PASS`);
