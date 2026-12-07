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


import { initializeMinorLeagueOptions } from "../../src/lib/play-gm/initializeMinorLeagueOptions";
import { assignPlayerToMinorLeagues } from "../../src/lib/play-gm/assignPlayerToMinorLeagues";

const wells = makePlayer(669224, 1, {
  name: "Austin Wells",
  position: "C",
  rosterStatus: "active",
  onActiveRoster: true,
});

const input: GMUniverse = {
  ...universe,
  season: 2027,
  players: [...universe.players, wells],
  teams: universe.teams.map(team =>
    team.id === 1
      ? {
          ...team,
          playerIds: [...team.playerIds, wells.id],
        }
      : team
  ),
};

const original = structuredClone(input);
const migrated = initializeMinorLeagueOptions(input);

const player = (state: GMUniverse) =>
  state.players.find(p => p.id === wells.id)!;

assert.equal(
  player(migrated).minorLeagueOptions?.remainingOptionYears,
  3
);
pass("Austin Wells sourced option balance imported");

assert.equal(
  player(migrated).assignmentRights?.majorLeagueServiceDays,
  547
);
pass("Sourced service time imported");

assert.equal(
  player(migrated).minorLeagueOptions?.source,
  "sourced"
);
pass("Source classification preserved");

const optioned = assignPlayerToMinorLeagues(
  migrated,
  1,
  wells.id,
  { optionAvailable: true }
);

assert.equal(player(optioned).rosterStatus, "minor-league");
assert.equal(player(optioned).onActiveRoster, false);
assert.equal(player(optioned).onFortyMan, true);
pass("Sourced player successfully optioned");

assert.equal(
  player(optioned).minorLeagueOptions?.optionalAssignmentsThisSeason,
  1
);
pass("Optional assignment recorded");

const repeated = initializeMinorLeagueOptions(optioned);

assert.deepEqual(
  player(repeated).minorLeagueOptions,
  player(optioned).minorLeagueOptions
);
pass("Migration preserves gameplay option usage");

assert.equal(
  initializeMinorLeagueOptions(migrated),
  migrated
);
pass("Repeated migration requires no additional update");

assert.deepEqual(input, original);
pass("Original universe unchanged");

assert.deepEqual(migrated.teams, input.teams);
pass("Team ownership and payroll preserved");

assert.equal(
  migrated.players.find(p => p.id === 100)
    ?.minorLeagueOptions?.remainingOptionYears,
  null
);
pass("Unmatched player remains unknown");

console.log("SOURCED OPTION DATA TESTS: PASS");
