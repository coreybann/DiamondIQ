import { assignPlayerToMinorLeagues } from "../../src/lib/play-gm/assignPlayerToMinorLeagues";
import { evaluateMinorLeagueAssignmentEligibility } from "../../src/lib/play-gm/evaluateMinorLeagueAssignmentEligibility";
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


const ready = activateRosterPlayer(
  universe, 1, 100
);

ready.players = ready.players.map(p =>
  p.id === 100
    ? {
        ...p,
        assignmentRights: {
          majorLeagueServiceDays: 344,
          previousCareerOutrights: 0,
          priorSeasonSuperTwo: false,
        },
      }
    : p
);


ready.players = ready.players.map(player =>
  player.id === 100
    ? {
        ...player,
        minorLeagueOptions: {
          remainingOptionYears: 2,
          season: ready.season,
          optionUsedThisSeason: false,
          optionalAssignmentsThisSeason: 0,
          optionalAssignmentDaysThisSeason: 0,
          lastOptionalAssignmentDate: null,
          lastRecallDate: null,
          source: "simulated" as const,
        },
      }
    : player
);

const before = structuredClone(ready);

const eligibility =
  evaluateMinorLeagueAssignmentEligibility(
    ready, 1, 100
  );

assert.equal(eligibility.eligible, true);

assert.equal(eligibility.serviceTimeKnown, true);
assert.equal(eligibility.requiresConsent, false);
pass("Eligible player approved for assignment");

const assigned = assignPlayerToMinorLeagues(
  ready, 1, 100,
  { optionAvailable: true }
);

const player = assigned.players.find(
  p => p.id === 100
)!;

assert.equal(player.rosterStatus, "minor-league");
assert.equal(player.onActiveRoster, false);
assert.equal(player.onFortyMan, true);
pass("Optional assignment completed");

assert.equal(player.organizationId, 1);
assert.equal(player.salaryMillions, 2);
assert.equal(player.contractStatus, "Under contract");
assert.deepEqual(assigned.teams, ready.teams);
pass("Ownership, contract and payroll preserved");

assert.equal(assigned.transactions.length, 2);
assert.equal(assigned.transactions[1].type, "roster-move");
assert.deepEqual(assigned.transactions[1].playerIds, [100]);
assert.equal(assigned.transactions[1].date, ready.currentDate);
pass("Assignment transaction recorded");

assert.throws(() =>
  assignPlayerToMinorLeagues(
    ready, 1, 100,
    { optionAvailable: false }
  )
);
pass("Unavailable option blocks assignment");

const veteran = structuredClone(ready);

veteran.players.find(
  p => p.id === 100
)!.assignmentRights!.majorLeagueServiceDays = 860;

assert.throws(() =>
  assignPlayerToMinorLeagues(
    veteran, 1, 100,
    { optionAvailable: true }
  )
);
pass("Five-year service consent required");

const consented = assignPlayerToMinorLeagues(
  veteran, 1, 100,
  {
    optionAvailable: true,
    playerConsentGranted: true,
  }
);

assert.equal(
  consented.players.find(
    p => p.id === 100
  )!.rosterStatus,
  "minor-league"
);
pass("Authorized veteran assignment completed");

const unknown = structuredClone(ready);

unknown.players.find(
  p => p.id === 100
)!.assignmentRights!.majorLeagueServiceDays = null;

assert.throws(() =>
  assignPlayerToMinorLeagues(
    unknown, 1, 100,
    { optionAvailable: true }
  )
);
pass("Unknown service time requires review");

assert.throws(() =>
  assignPlayerToMinorLeagues(
    assigned, 1, 100,
    { optionAvailable: true }
  )
);
pass("Duplicate assignment rejected");

assert.throws(() =>
  assignPlayerToMinorLeagues(
    ready, 2, 100,
    { optionAvailable: true }
  )
);
pass("Other organization protected");

for (const id of [102, 103, 104]) {
  assert.throws(() =>
    assignPlayerToMinorLeagues(
      ready, 1, id,
      { optionAvailable: true }
    )
  );
}
pass("Ineligible roster statuses rejected");

assert.throws(
  () => activateRosterPlayer(assigned, 1, 100),
  /10 more days/
);

pass("Premature recall rejected");

const recallDate = new Date(
  assigned.currentDate + "T00:00:00Z"
);

recallDate.setUTCDate(recallDate.getUTCDate() + 10);

const recalled = activateRosterPlayer(
  {
    ...assigned,
    currentDate: recallDate.toISOString().slice(0, 10),
  },
  1,
  100
);

assert.equal(
  recalled.players.find(
    p => p.id === 100
  )!.onActiveRoster,
  true
);

assert.equal(
  recalled.players.find(
    p => p.id === 100
  )!.rosterStatus,
  "active"
);
pass("Assigned player supports structural recall");

assert.deepEqual(ready, before);
pass("Original universe unchanged");

console.log("\nMINOR LEAGUE ASSIGNMENT TESTS: PASS");
