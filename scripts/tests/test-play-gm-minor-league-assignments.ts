import { isMinorLeaguePlayerAvailable } from "../../src/lib/play-gm/allocateMinorLeaguePlayingTime";
import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  getMinorLeagueLevelFromSportId,
  estimateMinorLeagueLevel,
  synchronizeMinorLeagueAssignments,
  getMinorLeagueAssignment,
} from "../../src/lib/play-gm/manageMinorLeagueAssignments";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function player(
  id: number,
  age: number | null,
  overrides: Partial<GMPlayer> = {}
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Minor league",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
    ...overrides,
  };
}

const players = [
  player(101, 19),
  player(102, 21),
  player(103, 23),
  player(104, 27),
  player(105, 19, {
    minorLeagueLevel: "AA",
  }),
  player(106, 21, {
    onFortyMan: true,
    rosterStatus: "minor-league",
  }),
  player(107, 28, {
    onFortyMan: true,
    onActiveRoster: true,
    rosterStatus: "active",
  }),
  player(108, 25, {
    organizationId: null,
    rosterStatus: "free-agent",
  }),
];

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-06",
  currentDate: "2026-12-06",
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, index) => ({
      id: index + 1,
      name: "Team " + (index + 1),
      abbreviation: "T" + (index + 1),
      playerIds: players.filter(
        p => p.organizationId === index + 1
      ).map(p => p.id),
      payrollMillions: 0,
      payrollKnown: false,
    })
  ),
  players,
  transactions: [],
};

assert.equal(getMinorLeagueLevelFromSportId(11), "AAA");
assert.equal(getMinorLeagueLevelFromSportId(12), "AA");
assert.equal(getMinorLeagueLevelFromSportId(13), "High-A");
assert.equal(getMinorLeagueLevelFromSportId(14), "Single-A");
pass("MLB affiliate sport ID mapping");

assert.equal(getMinorLeagueLevelFromSportId(16), null);
assert.equal(getMinorLeagueLevelFromSportId(999), null);
pass("Unsupported levels not misidentified");

assert.equal(estimateMinorLeagueLevel(player(200, null)), "Single-A");
pass("Missing age fallback");

const snapshot = structuredClone(universe);
const initialized = synchronizeMinorLeagueAssignments(universe);

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

assert.equal(initialized.minorLeagueSimulation?.season, 2027);
pass("Correct simulation season");

assert.equal(initialized.minorLeagueSimulation?.assignments.length, 6);
pass("Eligible players assigned");

for (const [id, level] of [
  [101, "Single-A"],
  [102, "High-A"],
  [103, "AA"],
  [104, "AAA"],
] as const) {
  assert.equal(
    getMinorLeagueAssignment(initialized, id)?.level,
    level
  );
}
pass("Fallback competition levels");

assert.equal(
  getMinorLeagueAssignment(initialized, 105)?.level,
  "AA"
);
pass("Sourced affiliate level preserved");

assert.equal(
  getMinorLeagueAssignment(initialized, 106)?.level,
  "AAA"
);
pass("Optioned 40-man player assigned");

assert.equal(getMinorLeagueAssignment(initialized, 107), null);
pass("Active MLB player excluded");

assert.equal(getMinorLeagueAssignment(initialized, 108), null);
pass("Free agent excluded");

assert.equal(
  synchronizeMinorLeagueAssignments(initialized),
  initialized
);
pass("Repeated synchronization idempotent");

const next = structuredClone(initialized);
next.currentDate = "2026-12-07";
next.players[0].age = 25;

const preserved = synchronizeMinorLeagueAssignments(next);

assert.equal(
  getMinorLeagueAssignment(preserved, 101)?.level,
  "Single-A"
);
pass("Existing assignments preserved despite aging");

const injured = structuredClone(initialized);
injured.players[0].rosterStatus = "injured";

assert.equal(
  getMinorLeagueAssignment(
    synchronizeMinorLeagueAssignments(injured),
    101
  )?.level,
  "Single-A"
);
pass("Injured minor leaguer retains affiliate");

const promoted = structuredClone(initialized);
promoted.players[0].rosterStatus = "active";
promoted.players[0].onActiveRoster = true;
promoted.players[0].onFortyMan = true;

assert.equal(
  getMinorLeagueAssignment(
    synchronizeMinorLeagueAssignments(promoted),
    101
  ),
  null
);
pass("MLB promotion removes affiliate assignment");

const traded = structuredClone(initialized);
traded.currentDate = "2026-12-08";
traded.players[0].organizationId = 2;
traded.teams[0].playerIds =
  traded.teams[0].playerIds.filter(id => id !== 101);
traded.teams[1].playerIds.push(101);

const transferred = synchronizeMinorLeagueAssignments(traded);

assert.equal(
  getMinorLeagueAssignment(transferred, 101)?.organizationId,
  2
);
assert.equal(
  getMinorLeagueAssignment(transferred, 101)?.assignedDate,
  "2026-12-08"
);
assert.equal(
  getMinorLeagueAssignment(transferred, 101)?.level,
  "Single-A"
);
pass("Traded prospect reassigned to acquiring organization");

const signed = structuredClone(initialized);
signed.players.push(player(109, 18));
signed.teams[0].playerIds.push(109);

assert.equal(
  getMinorLeagueAssignment(
    synchronizeMinorLeagueAssignments(signed),
    109
  )?.level,
  "Single-A"
);
pass("New prospect automatically assigned");

const released = structuredClone(initialized);
released.players[0].organizationId = null;
released.players[0].rosterStatus = "free-agent";
released.teams[0].playerIds =
  released.teams[0].playerIds.filter(id => id !== 101);

assert.equal(
  getMinorLeagueAssignment(
    synchronizeMinorLeagueAssignments(released),
    101
  ),
  null
);
pass("Released player removed from affiliate");

assert.throws(() =>
  synchronizeMinorLeagueAssignments({
    ...initialized,
    season: 2028,
  })
);
pass("Unprocessed season rollover rejected");

const copy = getMinorLeagueAssignment(initialized, 101)!;
copy.level = "AAA";

assert.equal(
  getMinorLeagueAssignment(initialized, 101)?.level,
  "Single-A"
);
pass("Assignment lookup protects stored data");

console.log();


const veteran = player(300, 34, {
  onFortyMan: true,
  rosterStatus: "40-man",
  salaryMillions: 35,
  salaryType: "simulated",
});

const veteranUniverse = structuredClone(universe);
veteranUniverse.players.push(veteran);
veteranUniverse.teams[0].playerIds.push(veteran.id);

const veteranSnapshot = structuredClone(veteranUniverse);

const veteranSynced =
  synchronizeMinorLeagueAssignments(veteranUniverse);

assert.equal(
  getMinorLeagueAssignment(veteranSynced, veteran.id),
  null
);
pass("Inactive MLB veteran excluded from affiliates");

assert.equal(
  isMinorLeaguePlayerAvailable(veteranSynced, veteran),
  false
);
pass("Inactive MLB veteran excluded from playing time");

const stale = structuredClone(veteranSynced);

stale.minorLeagueSimulation!.assignments.push({
  playerId: veteran.id,
  organizationId: 1,
  level: "AAA",
  assignedDate: stale.currentDate,
});

assert.equal(
  getMinorLeagueAssignment(
    synchronizeMinorLeagueAssignments(stale),
    veteran.id
  ),
  null
);
pass("Incorrect legacy affiliate assignment removed");

const optioned = structuredClone(veteranSynced);
const optionedPlayer = optioned.players.find(
  item => item.id === veteran.id
)!;

optionedPlayer.rosterStatus = "minor-league";

const optionedSynced =
  synchronizeMinorLeagueAssignments(optioned);

assert.equal(
  getMinorLeagueAssignment(optionedSynced, veteran.id)?.level,
  "AAA"
);
pass("Explicit veteran minor league assignment preserved");

assert.equal(
  isMinorLeaguePlayerAvailable(
    optionedSynced,
    optionedPlayer
  ),
  true
);
pass("Legitimate optioned veteran can receive playing time");

assert.equal(optionedPlayer.onFortyMan, true);
pass("Optioned player retains 40-man membership");

assert.deepEqual(veteranUniverse, veteranSnapshot);
assert.deepEqual(veteranSynced.players, veteranUniverse.players);
assert.deepEqual(veteranSynced.teams, veteranUniverse.teams);
pass("Player ownership, contracts and payroll unchanged");

console.log("TESTS PASSED: " + passed + "/27");
console.log("MINOR LEAGUE ASSIGNMENTS: PASS");
