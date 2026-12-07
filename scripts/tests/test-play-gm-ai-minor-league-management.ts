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
  runAIMinorLeagueManagement,
} from "../../src/lib/play-gm/runAIMinorLeagueManagement";

import {
  createEmptyMinorLeagueBattingStats,
} from "../../src/lib/play-gm/simulateMinorLeagueHitting";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
  type GMManagementControl,
} from "../../src/lib/play-gm/managementResponsibilityTypes";

const world = structuredClone(
  simulate(universe).universe
);

world.currentDate = "2027-06-15";

const state = world.minorLeagueSimulation!;

state.statistics = [];

const humanProspect = world.players.find(
  p => p.organizationId === 1 &&
    p.position === "SS"
)!;

const aiHitters = world.players.filter(
  p => p.organizationId === 2 &&
    p.position === "SS"
);

function setPerformance(
  player: GMPlayer,
  strong: boolean
) {
  player.prospectDevelopmentScore =
    strong ? 80 : 35;

  state.statistics.push({
    playerId: player.id,
    organizationId: player.organizationId!,
    level: "AA",
    season: 2027,
    batting: {
      ...createEmptyMinorLeagueBattingStats(),
      games: 50,
      plateAppearances: 200,
      atBats: 180,
      hits: strong ? 65 : 25,
      doubles: strong ? 15 : 3,
      triples: strong ? 2 : 0,
      homeRuns: strong ? 12 : 1,
      walks: 20,
      strikeouts: strong ? 30 : 70,
      totalBases: strong ? 120 : 31,
    },
    pitching: null,
  });
}

setPerformance(humanProspect, true);
setPerformance(aiHitters[0], true);
setPerformance(aiHitters[1], false);

const worldSnapshot = structuredClone(world);

const review = (value: GMUniverse) =>
  runAIMinorLeagueManagement(value, 1);

const result = review(world);

assert.equal(result.reviewed, true);
pass("Weekly AI review executed");

assert.equal(result.organizationsReviewed, 29);
pass("All 29 AI organizations reviewed");

assert.equal(result.promotions, 1);
pass("Strong AI prospect automatically promoted");

assert.equal(result.demotions, 1);
pass("Struggling AI prospect automatically demoted");

assert.equal(result.moves.length, 2);
pass("Completed moves summarized");

const assignment = (
  value: GMUniverse,
  playerId: number
) =>
  value.minorLeagueSimulation!.assignments.find(
    a => a.playerId === playerId
  )!;

assert.equal(
  assignment(
    result.universe, aiHitters[0].id
  ).level,
  "AAA"
);
pass("AI promotion advances one level");

assert.equal(
  assignment(
    result.universe, aiHitters[1].id
  ).level,
  "High-A"
);
pass("AI demotion lowers one level");

assert.equal(
  assignment(
    result.universe, humanProspect.id
  ).level,
  "AA"
);
pass("Human organization protected");

assert.deepEqual(
  result.universe.minorLeagueSimulation!.statistics,
  world.minorLeagueSimulation!.statistics
);
pass("Historical statistics preserved");

assert.deepEqual(
  result.universe.teams,
  world.teams
);
pass("Ownership and payroll preserved");

assert.equal(
  result.universe.transactions.length,
  world.transactions.length + 2
);
pass("AI movement transactions recorded");

assert.equal(
  review(result.universe).moves.length,
  0
);
pass("Repeated review does not duplicate moves");

assert.deepEqual(
  review(world),
  result
);
pass("Deterministic AI decisions");

assert.equal(
  review({
    ...world,
    currentDate: "2027-06-16",
  }).reviewed,
  false
);
pass("Non-review days skipped");

assert.equal(
  review({
    ...world,
    currentDate: "2027-11-02",
  }).reviewed,
  false
);
pass("Offseason review skipped");

const delegated = structuredClone(world);

delegated.managementResponsibilitySettings = {
  modelVersion: 1,
  humanTeamId: 1,
  updatedDate: delegated.currentDate,
  assignments: Object.fromEntries(
    GM_MANAGEMENT_RESPONSIBILITIES.map(
      responsibility => [
        responsibility,
        responsibility === "rosterManagement"
          ? "automatic"
          : "manual",
      ]
    )
  ) as Record<
    typeof GM_MANAGEMENT_RESPONSIBILITIES[number],
    GMManagementControl
  >,
};

const delegatedResult = review(delegated);

assert.equal(
  delegatedResult.organizationsReviewed,
  30
);

assert.equal(
  assignment(
    delegatedResult.universe,
    humanProspect.id
  ).level,
  "AAA"
);
pass("Delegated human roster management supported");

const injured = structuredClone(world);

injured.players.find(
  p => p.id === aiHitters[0].id
)!.rosterStatus = "injured";

assert.ok(
  !review(injured).moves.some(
    move => move.playerId === aiHitters[0].id
  )
);
pass("Injured prospects excluded");

const mlbCandidate = structuredClone(world);

assignment(
  mlbCandidate, aiHitters[0].id
).level = "AAA";

mlbCandidate.minorLeagueSimulation!
  .statistics.find(
    record => record.playerId === aiHitters[0].id
  )!.level = "AAA";

assert.ok(
  !review(mlbCandidate).moves.some(
    move => move.playerId === aiHitters[0].id
  )
);
pass("MLB consideration cannot bypass roster rules");

const overloaded = structuredClone(world);

for (const prospect of aiHitters.slice(2, 8)) {
  overloaded.players.find(
    p => p.id === prospect.id
  )!.prospectDevelopmentScore = 85;

  const template = overloaded.minorLeagueSimulation!
    .statistics.find(
      record => record.playerId === aiHitters[0].id
    )!;

  overloaded.minorLeagueSimulation!.statistics.push({
    ...structuredClone(template),
    playerId: prospect.id,
  });
}

const limited = review(overloaded);

assert.equal(limited.moves.length, 3);
pass("Maximum three moves per organization per review");

assert.equal(
  review(limited.universe).moves.length,
  0
);
pass("Repeated review cannot bypass movement limit");

assert.throws(() =>
  runAIMinorLeagueManagement(world, 999)
);
pass("Invalid human organization rejected");

assert.throws(() =>
  review({
    ...world,
    currentDate: "invalid",
  })
);
pass("Invalid review date rejected");

assert.deepEqual(world, worldSnapshot);
pass("Original universe unchanged");

assert.deepEqual(
  JSON.parse(JSON.stringify(result.universe)),
  result.universe
);
pass("Save serialization compatibility");

console.log();
console.log("TESTS PASSED: " + passed + "/24");
console.log("AI MINOR LEAGUE MANAGEMENT: PASS");
