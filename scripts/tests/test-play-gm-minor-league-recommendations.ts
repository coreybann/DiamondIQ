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
  evaluateMinorLeagueMovement,
  getMinorLeagueMovementRecommendations,
} from "../../src/lib/play-gm/evaluateMinorLeagueMovement";

import {
  createEmptyMinorLeagueBattingStats,
} from "../../src/lib/play-gm/simulateMinorLeagueHitting";

import {
  createEmptyMinorLeaguePitchingStats,
} from "../../src/lib/play-gm/simulateMinorLeaguePitching";

const initialized = simulate(universe).universe;

const world = structuredClone(initialized);

world.currentDate = "2027-06-15";

const state = world.minorLeagueSimulation!;

state.statistics = [];

const hitter = world.players.find(
  p => p.position === "SS"
)!;

const pitcher = world.players.find(
  p => p.position === "SP"
)!;

const hitterAssignment = state.assignments.find(
  a => a.playerId === hitter.id
)!;

const pitcherAssignment = state.assignments.find(
  a => a.playerId === pitcher.id
)!;

hitter.prospectDevelopmentScore = 80;

const evaluate = () =>
  evaluateMinorLeagueMovement(world, hitter.id)!;

assert.equal(evaluate().recommendation, "retain");
assert.equal(evaluate().sufficientSample, false);
pass("Missing statistics prevent premature promotion");

const batting = {
  ...createEmptyMinorLeagueBattingStats(),
  games: 50,
  plateAppearances: 200,
  atBats: 180,
  hits: 65,
  doubles: 15,
  triples: 2,
  homeRuns: 12,
  walks: 20,
  strikeouts: 30,
  totalBases: 120,
};

state.statistics.push({
  playerId: hitter.id,
  organizationId: hitter.organizationId!,
  season: 2027,
  level: "AA",
  batting,
  pitching: null,
});

assert.equal(evaluate().recommendation, "promote");
pass("Strong Double-A hitter recommended for promotion");

assert.equal(evaluate().recommendedLevel, "AAA");
pass("Promotion advances exactly one competition level");

assert.equal(evaluate().confidence, "high");
pass("Large batting sample increases confidence");

assert.equal(evaluate().sufficientSample, true);
pass("Qualified statistical sample recognized");

hitterAssignment.level = "AAA";
state.statistics[0].level = "AAA";

assert.equal(
  evaluate().recommendation,
  "mlb-consideration"
);

assert.equal(evaluate().recommendedLevel, "MLB");
pass("Triple-A standout receives MLB consideration");

hitterAssignment.level = "AA";
state.statistics[0].level = "AA";

hitter.prospectDevelopmentScore = 40;

state.statistics[0].batting = {
  ...batting,
  hits: 25,
  doubles: 3,
  triples: 0,
  homeRuns: 1,
  totalBases: 31,
};

assert.equal(evaluate().recommendation, "demote");
assert.equal(evaluate().recommendedLevel, "High-A");
pass("Struggling underdeveloped hitter recommended for demotion");

hitterAssignment.level = "Single-A";
state.statistics[0].level = "Single-A";

hitter.prospectDevelopmentScore = 15;

assert.equal(evaluate().recommendation, "retain");
pass("Lowest competition level cannot demote further");

hitterAssignment.level = "AA";
state.statistics[0].level = "AA";

hitter.prospectDevelopmentScore = 80;

assert.equal(evaluate().recommendation, "retain");
pass("Strong ability prevents performance-only demotion");

hitter.prospectDevelopmentScore = 40;
state.statistics[0].batting = { ...batting };

assert.equal(evaluate().recommendation, "retain");
pass("Strong statistics alone do not force promotion");

hitter.prospectDevelopmentScore = 80;

state.statistics[0].batting = {
  ...batting,
  plateAppearances: 99,
};

assert.equal(evaluate().sufficientSample, false);
assert.equal(evaluate().recommendation, "retain");
pass("Minimum batting sample enforced");

state.statistics[0].batting = { ...batting };

hitterAssignment.assignedDate = "2027-06-10";

assert.equal(evaluate().recommendation, "retain");
pass("Recent affiliate assignment prevents rapid movement");

hitterAssignment.assignedDate = "2027-04-02";

pitcher.prospectDevelopmentScore = 80;

state.statistics.push({
  playerId: pitcher.id,
  organizationId: pitcher.organizationId!,
  season: 2027,
  level: "AA",
  batting: null,
  pitching: {
    ...createEmptyMinorLeaguePitchingStats(),
    games: 12,
    gamesStarted: 12,
    outsRecorded: 180,
    battersFaced: 230,
    hitsAllowed: 35,
    walksAllowed: 15,
    strikeouts: 75,
    runsAllowed: 12,
    earnedRuns: 10,
    homeRunsAllowed: 3,
  },
});

const evaluatePitcher = () =>
  evaluateMinorLeagueMovement(world, pitcher.id)!;

assert.equal(
  evaluatePitcher().recommendation,
  "promote"
);
pass("Strong pitcher recommended for promotion");

assert.equal(evaluatePitcher().confidence, "high");
pass("Large pitching sample increases confidence");

pitcher.prospectDevelopmentScore = 35;

state.statistics[1].pitching!.earnedRuns = 45;
state.statistics[1].pitching!.runsAllowed = 50;
state.statistics[1].pitching!.hitsAllowed = 85;
state.statistics[1].pitching!.walksAllowed = 40;

assert.equal(
  evaluatePitcher().recommendation,
  "demote"
);
pass("Struggling pitcher recommended for demotion");

state.statistics[1].pitching!.outsRecorded = 89;

assert.equal(
  evaluatePitcher().sufficientSample,
  false
);
pass("Minimum pitching sample enforced");

hitter.rosterStatus = "injured";

assert.equal(
  evaluateMinorLeagueMovement(world, hitter.id),
  null
);
pass("Injured players excluded");

hitter.rosterStatus = "active";
hitter.onActiveRoster = true;
hitter.onFortyMan = true;

assert.equal(
  evaluateMinorLeagueMovement(world, hitter.id),
  null
);
pass("Active MLB players excluded");

hitter.rosterStatus = "minor-league";
hitter.onActiveRoster = false;
hitter.onFortyMan = false;

assert.equal(
  evaluateMinorLeagueMovement(world, 999999),
  null
);
pass("Unknown player handled");

assert.ok(
  getMinorLeagueMovementRecommendations(
    world, 1
  ).every(
    result => result.organizationId === 1
  )
);
pass("Organization-specific recommendations");

assert.ok(
  getMinorLeagueMovementRecommendations(
    world
  ).length >
  getMinorLeagueMovementRecommendations(
    world, 1
  ).length
);
pass("League-wide recommendations");

const movementSnapshot = structuredClone(world);

assert.deepEqual(
  getMinorLeagueMovementRecommendations(world),
  getMinorLeagueMovementRecommendations(world)
);
pass("Deterministic recommendations");

assert.deepEqual(world, movementSnapshot);
pass("Recommendations do not modify roster or statistics");

console.log();
console.log("TESTS PASSED: " + passed + "/23");
console.log("MINOR LEAGUE MOVEMENT RECOMMENDATIONS: PASS");
