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


import { evaluateArbitrationEligibility } from "../../src/lib/play-gm/evaluateArbitrationEligibility";
import { evaluateSuperTwoEligibility } from "../../src/lib/play-gm/evaluateSuperTwoEligibility";

function checkEligibility(
  days: number | null,
  superTwo: boolean | null,
  expected: string
) {
  const player = makePlayer(999, 1, {
    assignmentRights: {
      majorLeagueServiceDays: days,
      previousCareerOutrights: null,
      priorSeasonSuperTwo: superTwo,
    },
  });

  assert.equal(
    evaluateArbitrationEligibility(player).status,
    expected
  );
}

checkEligibility(343, null, "pre-arbitration");
pass("Below two years remains pre-arbitration");

checkEligibility(400, false, "pre-arbitration");
pass("Nonqualifying two-year player remains pre-arbitration");

checkEligibility(400, true, "arbitration-eligible");
pass("Super Two player qualifies");

checkEligibility(400, null, "requires-review");
pass("Unknown Super Two status requires review");

checkEligibility(516, null, "arbitration-eligible");
pass("Three-year arbitration threshold");

checkEligibility(1031, null, "arbitration-eligible");
pass("Arbitration eligibility below six years");

checkEligibility(1032, null, "free-agency-service-threshold");
pass("Six-year free agency service threshold");

checkEligibility(null, null, "requires-review");
checkEligibility(-1, null, "requires-review");
checkEligibility(400.5, null, "requires-review");
pass("Missing and invalid service time protected");

const candidates = Array.from(
  { length: 100 },
  (_, i) => ({
    playerId: i + 1,
    majorLeagueServiceDays: 500 - i,
    priorSeasonServiceDays: 100,
  })
);

const before = structuredClone(candidates);
const result = evaluateSuperTwoEligibility(candidates);

assert.equal(result.candidateCount, 100);
assert.equal(result.qualifyingPlayerIds.length, 22);
assert.equal(result.cutoffServiceDays, 479);
pass("Top 22 percent qualify");

assert.deepEqual(candidates, before);
pass("Candidate data remains unchanged");

const excluded = evaluateSuperTwoEligibility([
  {
    playerId: 1,
    majorLeagueServiceDays: 500,
    priorSeasonServiceDays: 85,
  },
  {
    playerId: 2,
    majorLeagueServiceDays: 343,
    priorSeasonServiceDays: 100,
  },
  {
    playerId: 3,
    majorLeagueServiceDays: 516,
    priorSeasonServiceDays: 100,
  },
]);

assert.equal(excluded.candidateCount, 0);
assert.equal(excluded.cutoffServiceDays, null);
assert.equal(excluded.qualifyingPlayerIds.length, 0);
pass("Ineligible service-time candidates excluded");

const tied = evaluateSuperTwoEligibility(
  Array.from({ length: 10 }, (_, i) => ({
    playerId: i + 1,
    majorLeagueServiceDays:
      i < 4 ? 500 : 400,
    priorSeasonServiceDays: 100,
  }))
);

assert.equal(tied.qualifyingPlayerIds.length, 4);
pass("Players tied at qualifying cutoff included");

assert.throws(() =>
  evaluateSuperTwoEligibility([
    candidates[0],
    candidates[0],
  ])
);
pass("Duplicate candidates rejected");

console.log("\\nARBITRATION ELIGIBILITY TESTS: PASS");
