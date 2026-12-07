import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  runDailyMinorLeagueSimulation,
  getMinorLeaguePlayerStatistics,
} from "../../src/lib/play-gm/runDailyMinorLeagueSimulation";

import {
  getMinorLeaguePlayingDays,
} from "../../src/lib/play-gm/minorLeagueCalendar";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function player(
  id: number,
  position: string,
  organizationId: number
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age: 23,
    position,
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Minor league",
    prospectProjectionScore: 60,
    prospectDevelopmentScore: 55,
    minorLeagueLevel: "AA",
  };
}

const players: GMPlayer[] = [];

for (const organizationId of [1, 2]) {
  const base = organizationId * 1000;

  for (let i = 0; i < 13; i++) {
    players.push(
      player(base + i, "SS", organizationId)
    );
  }

  for (let i = 0; i < 5; i++) {
    players.push(
      player(base + 100 + i, "SP", organizationId)
    );
  }

  for (let i = 0; i < 7; i++) {
    players.push(
      player(base + 200 + i, "RP", organizationId)
    );
  }
}

const dates = getMinorLeaguePlayingDays(2027, "AA");

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-06",
  currentDate: dates[0],
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, i) => ({
      id: i + 1,
      name: "Team " + (i + 1),
      abbreviation: "T" + (i + 1),
      playerIds: players.filter(
        p => p.organizationId === i + 1
      ).map(p => p.id),
      payrollMillions: 0,
      payrollKnown: false,
    })
  ),
  players,
  transactions: [],
};

const snapshot = structuredClone(universe);

const simulate = (world: GMUniverse) =>
  runDailyMinorLeagueSimulation(
    world, "test-franchise"
  );


import {
  moveMinorLeaguePlayer,
  moveHumanMinorLeaguePlayer,
} from "../../src/lib/play-gm/moveMinorLeaguePlayer";

import {
  synchronizeMinorLeagueAssignments,
} from "../../src/lib/play-gm/manageMinorLeagueAssignments";

import type {
  GMMinorLeagueLevel,
} from "../../src/lib/play-gm/minorLeagueSimulationTypes";

const initialized = simulate(universe).universe;

const world = {
  ...initialized,
  currentDate: "2027-06-15",
};

const target = world.players.find(
  p => p.organizationId === 1 &&
    p.position === "SS"
)!;

const worldSnapshot = structuredClone(world);

const promote = moveHumanMinorLeaguePlayer(
  world, 1, 1, target.id, "AAA"
);

const assignment = (value: GMUniverse) =>
  value.minorLeagueSimulation!.assignments.find(
    a => a.playerId === target.id
  )!;

assert.equal(assignment(promote).level, "AAA");
pass("Human GM can promote own prospect");

assert.equal(
  assignment(promote).assignedDate,
  world.currentDate
);
pass("Affiliate assignment date updated");

assert.equal(
  promote.players.find(
    p => p.id === target.id
  )!.minorLeagueLevel,
  "AAA"
);
pass("Player affiliate metadata updated");

assert.deepEqual(
  promote.minorLeagueSimulation!.statistics,
  world.minorLeagueSimulation!.statistics
);
pass("Existing player statistics preserved");

assert.deepEqual(
  promote.minorLeagueSimulation!.affiliateRecords,
  world.minorLeagueSimulation!.affiliateRecords
);
pass("Affiliate standings preserved");

assert.deepEqual(promote.teams, world.teams);
pass("Organization ownership and payroll unchanged");

assert.deepEqual(
  promote.players.find(
    p => p.id === target.id
  ),
  {
    ...target,
    minorLeagueLevel: "AAA",
  }
);
pass("Contract and roster status preserved");

assert.equal(
  promote.transactions.length,
  world.transactions.length + 1
);

assert.equal(
  promote.transactions.at(-1)!.type,
  "roster-move"
);

assert.ok(
  promote.transactions.at(-1)!
    .description.startsWith("Promoted")
);
pass("Promotion transaction recorded");

const demote = moveHumanMinorLeaguePlayer(
  promote, 1, 1, target.id, "AA"
);

assert.equal(assignment(demote).level, "AA");

assert.ok(
  demote.transactions.at(-1)!
    .description.startsWith("Demoted")
);
pass("Human GM can demote own prospect");

const multipleLevels = moveHumanMinorLeaguePlayer(
  world, 1, 1, target.id, "Single-A"
);

assert.equal(
  assignment(multipleLevels).level,
  "Single-A"
);
pass("Manual movement across multiple levels supported");

assert.equal(
  assignment(
    synchronizeMinorLeagueAssignments(promote)
  ).level,
  "AAA"
);
pass("Manual affiliate assignment survives synchronization");

assert.throws(() =>
  moveHumanMinorLeaguePlayer(
    world, 1, 2, target.id, "AAA"
  )
);
pass("Human GM cannot control another organization");

const opposingPlayer = world.players.find(
  p => p.organizationId === 2
)!;

assert.throws(() =>
  moveHumanMinorLeaguePlayer(
    world, 1, 1, opposingPlayer.id, "AAA"
  )
);
pass("Opposing player movement rejected");

assert.throws(() =>
  moveMinorLeaguePlayer(
    world, 999, target.id, "AAA"
  )
);
pass("Unknown organization rejected");

assert.throws(() =>
  moveMinorLeaguePlayer(
    world, 1, 999999, "AAA"
  )
);
pass("Unknown player rejected");

assert.throws(() =>
  moveMinorLeaguePlayer(
    world, 1, target.id, "AA"
  )
);
pass("Duplicate affiliate assignment rejected");

assert.throws(() =>
  moveMinorLeaguePlayer(
    world, 1, target.id,
    "MLB" as GMMinorLeagueLevel
  )
);
pass("MLB promotion cannot bypass roster rules");

const injured = structuredClone(world);

injured.players.find(
  p => p.id === target.id
)!.rosterStatus = "injured";

assert.throws(() =>
  moveMinorLeaguePlayer(
    injured, 1, target.id, "AAA"
  )
);
pass("Injured player movement rejected");

const active = structuredClone(world);

const activePlayer = active.players.find(
  p => p.id === target.id
)!;

activePlayer.rosterStatus = "active";
activePlayer.onActiveRoster = true;
activePlayer.onFortyMan = true;

assert.throws(() =>
  moveMinorLeaguePlayer(
    active, 1, target.id, "AAA"
  )
);
pass("Active MLB player movement rejected");

const unassigned = structuredClone(world);

const unassignedPlayer = unassigned.players.find(
  p => p.id === target.id
)!;

unassignedPlayer.rosterStatus = "40-man";
unassignedPlayer.onFortyMan = true;
unassignedPlayer.onActiveRoster = false;

assert.throws(() =>
  moveMinorLeaguePlayer(
    unassigned, 1, target.id, "AAA"
  )
);
pass("Unassigned 40-man player movement rejected");

const optioned = structuredClone(world);

const optionedPlayer = optioned.players.find(
  p => p.id === target.id
)!;

optionedPlayer.rosterStatus = "minor-league";
optionedPlayer.onFortyMan = true;

const optionedMove = moveMinorLeaguePlayer(
  optioned, 1, target.id, "AAA"
);

assert.equal(
  optionedMove.players.find(
    p => p.id === target.id
  )!.onFortyMan,
  true
);

assert.equal(
  assignment(optionedMove).level,
  "AAA"
);
pass("Optioned 40-man player retains roster protection");

const aiMove = moveMinorLeaguePlayer(
  world, 2, opposingPlayer.id, "AAA"
);

assert.equal(
  aiMove.minorLeagueSimulation!.assignments.find(
    a => a.playerId === opposingPlayer.id
  )!.level,
  "AAA"
);
pass("Shared movement engine supports AI organizations");

assert.equal(
  new Set(
    demote.transactions.map(t => t.id)
  ).size,
  demote.transactions.length
);
pass("Movement transaction IDs remain unique");

assert.deepEqual(world, worldSnapshot);
pass("Original universe unchanged");

assert.deepEqual(
  JSON.parse(JSON.stringify(promote)),
  promote
);
pass("Save serialization compatibility");

console.log();
console.log("TESTS PASSED: " + passed + "/25");
console.log("MINOR LEAGUE ROSTER MOVEMENT: PASS");
