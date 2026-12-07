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


import {
  resolveTeamBattingLineup,
} from "../../src/lib/play-gm/resolveTeamBattingLineup";

import {
  updateTeamBattingLineup,
} from "../../src/lib/play-gm/updateTeamBattingLineup";

import {
  updateTeamManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

import {
  getTeamLineupConfiguration,
} from "../../src/lib/play-gm/persistTeamLineupConfigurations";

const expanded = structuredClone(universe);

const backupCatcher: GMPlayer = {
  ...expanded.players[0],
  id: 200,
  name: "Backup Catcher",
};

const backupOutfielder: GMPlayer = {
  ...expanded.players[5],
  id: 201,
  name: "Backup Outfielder",
};

expanded.players.push(
  backupCatcher,
  backupOutfielder
);

expanded.teams[0].playerIds.push(200, 201);

const leftLineup: GMBattingLineup = {
  opponentHand: "L",
  slots: structuredClone(lineup.slots),
};

leftLineup.slots[0].battingOrder = 2;
leftLineup.slots[1].battingOrder = 1;

const manual = updateTeamBattingLineup(
  updateTeamBattingLineup(
    expanded, 1, 1, lineup
  ),
  1, 1, leftLineup
);

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function resolve(
  current: GMUniverse,
  hand: "L" | "R" = "R",
  unavailable: ReadonlySet<number> = new Set()
) {
  return resolveTeamBattingLineup(
    current, 1, hand, lineup.slots, unavailable
  );
}

const snapshot = structuredClone(manual);

const right = resolve(manual);

assert.equal(right.manualManagement, true);
pass("Manual batting management recognized");

assert.deepEqual(right.slots, lineup.slots);
pass("Right-handed opponent lineup respected");

const left = resolve(manual, "L");

assert.equal(left.slots[0].playerId, 101);
assert.equal(left.slots[1].playerId, 100);
pass("Left-handed opponent lineup respected");

assert.deepEqual(right.replacementPlayerIds, []);
pass("Healthy lineup requires no replacements");

assert.deepEqual(manual, snapshot);
pass("Saved lineup preferences remain unchanged");

const injured = structuredClone(manual);

injured.players.find(
  player => player.id === 100
)!.rosterStatus = "injured";

const injuryResult = resolve(injured);

assert.equal(injuryResult.slots[0].playerId, 200);
assert.equal(injuryResult.slots[0].defensivePosition, "C");
pass("Injured catcher replaced by eligible backup");

assert.deepEqual(
  injuryResult.unavailablePlayerIds,
  [100]
);
pass("Unavailable starter identified");

assert.deepEqual(
  injuryResult.replacementPlayerIds,
  [200]
);
pass("Replacement hitter identified");

assert.deepEqual(
  getTeamLineupConfiguration(injured, 1)
    .battingLineups.find(
      entry => entry.opponentHand === "R"
    ),
  lineup
);
pass("Temporary replacement preserves saved lineup");

const rested = resolve(
  manual, "R", new Set([105])
);

assert.equal(rested.slots[5].playerId, 201);
pass("Externally unavailable outfielder replaced");

const multiple = resolve(
  manual, "R", new Set([100, 105])
);

assert.equal(multiple.slots[0].playerId, 200);
assert.equal(multiple.slots[5].playerId, 201);
pass("Multiple position-specific replacements supported");

const traded = structuredClone(manual);

traded.players.find(
  player => player.id === 100
)!.organizationId = 2;

assert.equal(resolve(traded).slots[0].playerId, 200);
pass("Departed player excluded");

const automatic = updateTeamManagementModes(
  manual, 1, 1, {
    lineupManagement: "automatic",
  }
);

const autoResult = resolve(automatic, "L");

assert.equal(autoResult.manualManagement, false);
assert.deepEqual(autoResult.slots, lineup.slots);
pass("Automatic management ignores saved batting order");

assert.deepEqual(
  resolve(expanded).slots,
  lineup.slots
);
pass("Legacy saves support automatic lineups");

const incomplete = structuredClone(manual);

incomplete.teamLineupConfigurations![0]
  .battingLineups.find(
    entry => entry.opponentHand === "R"
  )!.slots.pop();

assert.deepEqual(
  resolve(incomplete).slots,
  lineup.slots
);
pass("Incomplete manual lineup falls back automatically");

const emergency = resolve(
  manual, "R", new Set([100, 200])
);

assert.equal(emergency.slots.length, 9);
assert.ok(!emergency.slots.some(
  slot => slot.playerId === 100 ||
    slot.playerId === 200
));
pass("Emergency defensive replacement supported");

assert.equal(
  new Set(multiple.slots.map(
    slot => slot.playerId
  )).size,
  9
);
pass("Effective lineup contains nine unique players");

assert.equal(
  new Set(multiple.slots.map(
    slot => slot.defensivePosition
  )).size,
  9
);
pass("All defensive positions filled");

assert.deepEqual(
  multiple.slots.map(slot => slot.battingOrder),
  [1, 2, 3, 4, 5, 6, 7, 8, 9]
);
pass("Complete batting order maintained");

assert.throws(() =>
  resolve(manual, "R", new Set([100, 101, 102]))
);
pass("Insufficient available hitters rejected");

assert.throws(() =>
  resolveTeamBattingLineup(
    manual, 999, "R", lineup.slots
  )
);
pass("Unknown organization rejected");

assert.throws(() =>
  resolveTeamBattingLineup(
    manual, 1, "invalid" as never, lineup.slots
  )
);
pass("Invalid opponent handedness rejected");

console.log();
console.log(
  `BATTING LINEUP RESOLUTION: ${passed}/22 PASS`
);
