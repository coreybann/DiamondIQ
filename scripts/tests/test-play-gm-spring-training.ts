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


import { initializeSpringTraining } from "../../src/lib/play-gm/initializeSpringTraining";
import { inviteSpringTrainingPlayer } from "../../src/lib/play-gm/inviteSpringTrainingPlayer";
import { activateSpringTraining } from "../../src/lib/play-gm/activateSpringTraining";
import { synchronizeSpringTrainingRosters } from "../../src/lib/play-gm/synchronizeSpringTrainingRosters";
import { reassignSpringTrainingPlayer } from "../../src/lib/play-gm/reassignSpringTrainingPlayer";
import { runAISpringTrainingInvitations } from "../../src/lib/play-gm/runAISpringTrainingInvitations";
import { evaluateSpringTrainingPlayers } from "../../src/lib/play-gm/evaluateSpringTrainingPlayers";
import { recommendOpeningDayRoster } from "../../src/lib/play-gm/recommendOpeningDayRoster";
import { finalizeOpeningDayRoster } from "../../src/lib/play-gm/finalizeOpeningDayRoster";
import { runDailySpringTraining } from "../../src/lib/play-gm/runDailySpringTraining";

const original = structuredClone(universe);
const start = "2027-02-15";
const end = "2027-03-25";

const scheduled = initializeSpringTraining(
  universe, start, end
);

assert.equal(scheduled.springTraining?.camps.length, 30);
pass("All 30 camps initialized");

assert.equal(scheduled.springTraining?.status, "scheduled");
pass("Offseason camp scheduled");

assert.equal(
  initializeSpringTraining(scheduled, start, end),
  scheduled
);
pass("Duplicate initialization prevented");

assert.throws(() =>
  initializeSpringTraining(universe, end, start)
);
pass("Invalid calendar rejected");

assert.equal(
  scheduled.springTraining?.camps
    .find(camp => camp.teamId === 1)?.roster.some(entry => entry.playerId === 100),
  true
);
pass("Eligible 40-man player invited");

const invited = inviteSpringTrainingPlayer(
  scheduled, 1, 102
);

assert.equal(
  invited.springTraining?.camps
    .find(camp => camp.teamId === 1)?.roster.find(entry => entry.playerId === 102)?.invitationType,
  "non-roster"
);
pass("Non-roster invitation recorded");

assert.deepEqual(invited.players, scheduled.players);
assert.deepEqual(invited.teams, scheduled.teams);
pass("Invitation preserves roster and payroll");

assert.throws(() =>
  inviteSpringTrainingPlayer(invited, 1, 102)
);
pass("Duplicate invitation blocked");

assert.throws(() =>
  inviteSpringTrainingPlayer(scheduled, 2, 102)
);
pass("Cross-organization invitation blocked");

assert.throws(() =>
  inviteSpringTrainingPlayer(scheduled, 1, 100)
);
pass("40-man player cannot receive non-roster invitation");

assert.equal(
  activateSpringTraining(invited),
  invited
);
pass("Premature activation prevented");

const active = activateSpringTraining({
  ...invited,
  currentDate: start,
});

assert.equal(active.springTraining?.status, "active");

assert.equal(
  active.springTraining?.camps
    .find(camp => camp.teamId === 1)?.roster.find(entry => entry.playerId === 102)?.status,
  "in-camp"
);
pass("Camp activation successful");

const reassigned = reassignSpringTrainingPlayer(
  active, 1, 102
);

assert.equal(
  reassigned.springTraining?.camps
    .find(camp => camp.teamId === 1)?.roster.find(entry => entry.playerId === 102)?.status,
  "reassigned"
);
pass("Non-roster reassignment successful");

assert.deepEqual(reassigned.players, active.players);
assert.deepEqual(reassigned.teams, active.teams);
pass("Reassignment preserves contracts and payroll");

assert.throws(() =>
  reassignSpringTrainingPlayer(active, 1, 100)
);
pass("40-man reassignment requires separate assignment");

const released: GMUniverse = {
  ...active,
  players: active.players.map(player =>
    player.id === 100
      ? {
          ...player,
          organizationId: null,
          rosterStatus: "free-agent" as const,
          onFortyMan: false,
          onActiveRoster: false,
        }
      : player
  ),
  teams: active.teams.map(team =>
    team.id === 1
      ? {
          ...team,
          playerIds: team.playerIds.filter(id => id !== 100),
        }
      : team
  ),
};

const synchronized =
  synchronizeSpringTrainingRosters(released);

assert.equal(
  synchronized.springTraining?.camps
    .find(camp => camp.teamId === 1)?.roster.some(entry => entry.playerId === 100),
  false
);
pass("Released player removed from camp");

const projections = new Map([
  [100, { projectedWar: 2 }],
  [101, { projectedWar: 1 }],
  [102, { projectedWar: 0.5 }],
]);

const ai = runAISpringTrainingInvitations(
  active, 1, projections
);

assert.equal(ai.summary.teamsProcessed, 29);

assert.deepEqual(
  ai.universe.springTraining?.camps
    .find(camp => camp.teamId === 1),
  active.springTraining?.camps
    .find(camp => camp.teamId === 1)
);
pass("AI invitations preserve human control");

const evaluations = evaluateSpringTrainingPlayers(
  active, 1, projections
);

assert.equal(
  evaluations.find(player => player.playerId === 100)?.recommendation,
  "strong-candidate"
);
pass("Projected performance evaluation correct");

const recommendation = recommendOpeningDayRoster(
  active, 1, projections
);

assert.equal(
  recommendation.recommendedPlayerIds.includes(102),
  false
);
assert.equal(recommendation.requiresReview, true);
pass("Opening Day recommendations protect roster eligibility");

assert.throws(() =>
  finalizeOpeningDayRoster(active, 1)
);
pass("Incomplete Opening Day roster blocked");

const daily = runDailySpringTraining(
  universe, 1, start, end, projections
);

assert.equal(daily.summary.initialized, true);
assert.equal(daily.universe.springTraining?.camps.length, 30);
pass("Daily processor initializes spring training");

assert.deepEqual(universe, original);
pass("Original universe remains unchanged");

console.log("ALL 22 SPRING TRAINING CHECKS PASSED");
