import assert from "node:assert/strict";
import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";
import { activateRosterPlayer } from "../../src/lib/play-gm/activateRosterPlayer";
import { evaluateActiveRosterEligibility } from "../../src/lib/play-gm/evaluateActiveRosterEligibility";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

function makePlayer(
  id: number,
  teamId: number,
  overrides: Partial<GMPlayer> = {}
): GMPlayer {
  return {
    id,
    name: `Player ${id}`,
    age: 27,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId: teamId,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
    ...overrides,
  };
}

const players: GMPlayer[] = [
  makePlayer(100, 1),
  makePlayer(101, 2),
  makePlayer(102, 1, {
    rosterStatus: "minor-league",
    onFortyMan: false,
  }),
  makePlayer(103, 1, {
    rosterStatus: "injured",
  }),
  makePlayer(104, 1, {
    rosterStatus: "designated-for-assignment",
    onFortyMan: false,
  }),
];

const teams: GMTeam[] = Array.from(
  { length: 30 },
  (_, index) => ({
    id: index + 1,
    name: `Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: players
      .filter(p => p.organizationId === index + 1)
      .map(p => p.id),
    payrollMillions: 100,
    payrollKnown: true,
  })
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams,
  players,
  transactions: [],
};

const before = structuredClone(universe);

assert.equal(
  evaluateActiveRosterEligibility(
    universe, 1, 100
  ).eligible,
  true
);
pass("Eligible 40-man player approved");

const activated = activateRosterPlayer(
  universe, 1, 100
);

const player = activated.players.find(
  p => p.id === 100
)!;

assert.equal(player.onActiveRoster, true);
assert.equal(player.onFortyMan, true);
assert.equal(player.rosterStatus, "active");
pass("Player added to active roster");

assert.equal(player.organizationId, 1);
assert.equal(player.salaryMillions, 2);
assert.equal(player.contractStatus, "Under contract");
assert.deepEqual(activated.teams, universe.teams);
pass("Ownership, contracts and payroll preserved");

assert.equal(activated.transactions.length, 1);
assert.equal(activated.transactions[0].type, "roster-move");
assert.equal(activated.transactions[0].date, universe.currentDate);
assert.deepEqual(activated.transactions[0].playerIds, [100]);
assert.deepEqual(activated.transactions[0].teamIds, [1]);
pass("Activation transaction recorded");

assert.throws(() =>
  activateRosterPlayer(activated, 1, 100)
);
pass("Duplicate activation rejected");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 101)
);
pass("Other organization protected");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 102)
);
pass("Non-40-man player rejected");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 103)
);
pass("Injured player rejected");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 104)
);
pass("DFA player rejected");

const pendingDFA: GMUniverse = {
  ...universe,
  dfaRecords: [{
    id: "pending-dfa",
    playerId: 100,
    teamId: 1,
    designationDate: universe.currentDate,
    resolutionDeadline: "2026-12-12",
    status: "pending",
    waiverStartDate: null,
    waiverDeadline: null,
    resolvedDate: null,
    acquiringTeamId: null,
    salaryMillionsAtDesignation: 2,
  }],
};

assert.throws(() =>
  activateRosterPlayer(pendingDFA, 1, 100)
);
pass("Unresolved DFA record blocks activation");

const full = structuredClone(universe);

for (let i = 0; i < 26; i++) {
  const active = makePlayer(1000 + i, 1, {
    rosterStatus: "active",
    onActiveRoster: true,
  });

  full.players.push(active);
  full.teams[0].playerIds.push(active.id);
}

assert.throws(() =>
  activateRosterPlayer(full, 1, 100)
);
pass("Full 26-man roster protected");

const expanded = activateRosterPlayer(
  full, 1, 100, 28
);

assert.equal(
  expanded.players.filter(
    p => p.organizationId === 1 && p.onActiveRoster
  ).length,
  27
);
pass("Expanded roster capacity supported");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 100, 40)
);
pass("Invalid active roster limit rejected");

assert.throws(() =>
  activateRosterPlayer(universe, 1, 99999)
);

assert.throws(() =>
  activateRosterPlayer(universe, 99999, 100)
);
pass("Unknown player and organization rejected");

assert.deepEqual(universe, before);
pass("Original universe unchanged");

console.log("\nACTIVE ROSTER ACTIVATION TESTS: PASS");
