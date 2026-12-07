import { removeActiveRosterPlayer } from "../../src/lib/play-gm/removeActiveRosterPlayer";
import { evaluateActiveRosterRemoval } from "../../src/lib/play-gm/evaluateActiveRosterRemoval";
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


const activated = activateRosterPlayer(
  universe, 1, 100
);

const before = structuredClone(activated);

assert.equal(
  evaluateActiveRosterRemoval(
    activated, 1, 100
  ).eligible,
  true
);
pass("Active player eligible for removal");

const removed = removeActiveRosterPlayer(
  activated, 1, 100
);

const player = removed.players.find(
  p => p.id === 100
)!;

assert.equal(player.onActiveRoster, false);
assert.equal(player.onFortyMan, true);
assert.equal(player.rosterStatus, "40-man");
pass("Active roster spot cleared");

assert.equal(player.organizationId, 1);
assert.equal(player.salaryMillions, 2);
assert.equal(player.contractStatus, "Under contract");
assert.deepEqual(removed.teams, activated.teams);
pass("Ownership, contract and payroll preserved");

assert.equal(removed.transactions.length, 2);
assert.equal(removed.transactions[1].type, "roster-move");
assert.deepEqual(removed.transactions[1].playerIds, [100]);
assert.equal(removed.transactions[1].date, universe.currentDate);
pass("Roster removal transaction recorded");

assert.throws(() =>
  removeActiveRosterPlayer(removed, 1, 100)
);
pass("Duplicate removal rejected");

assert.throws(() =>
  removeActiveRosterPlayer(activated, 2, 100)
);
pass("Other organization protected");

for (const id of [102, 103, 104]) {
  assert.throws(() =>
    removeActiveRosterPlayer(universe, 1, id)
  );
}
pass("Ineligible roster statuses rejected");

assert.throws(() =>
  removeActiveRosterPlayer(activated, 1, 99999)
);

assert.throws(() =>
  removeActiveRosterPlayer(activated, 99999, 100)
);
pass("Unknown player and organization rejected");

const full = structuredClone(universe);

for (let i = 0; i < 26; i++) {
  const active = makePlayer(1000 + i, 1, {
    rosterStatus: "active",
    onActiveRoster: true,
  });

  full.players.push(active);
  full.teams[0].playerIds.push(active.id);
}

assert.equal(
  evaluateActiveRosterEligibility(full, 1, 100).eligible,
  false
);

const opened = removeActiveRosterPlayer(
  full, 1, 1000
);

assert.equal(
  evaluateActiveRosterEligibility(opened, 1, 100).eligible,
  true
);

const replacement = activateRosterPlayer(
  opened, 1, 100
);

assert.equal(
  replacement.players.filter(
    p => p.organizationId === 1 && p.onActiveRoster
  ).length,
  26
);
pass("Roster removal opens space for replacement");

assert.deepEqual(activated, before);
pass("Original universe unchanged");

console.log("\nACTIVE ROSTER REMOVAL TESTS: PASS");
