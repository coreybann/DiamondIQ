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
  integrateFranchiseMinorLeagues,
} from "../../src/lib/play-gm/integrateFranchiseMinorLeagues";

import {
  createEmptyMinorLeagueBattingStats,
} from "../../src/lib/play-gm/simulateMinorLeagueHitting";

const integrate = (world: GMUniverse) =>
  integrateFranchiseMinorLeagues(
    world, 1, "test-franchise"
  );

const first = integrate(universe);

assert.ok(first.minorLeagueSimulation);
pass("Legacy franchise simulation initialized");

assert.ok(
  first.minorLeagueSimulation!.statistics.length > 0
);
pass("Automatic daily player statistics");

assert.equal(
  first.minorLeagueSimulation!.lastSimulatedDate,
  dates[0]
);
pass("Automatic simulation date tracking");

assert.ok(
  first.minorLeagueSimulation!.affiliateRecords.length > 0
);
pass("Automatic affiliate standings");

assert.deepEqual(integrate(first), first);
pass("Repeated integration cannot duplicate statistics");

const second = integrate({
  ...first,
  currentDate: dates[1],
});

assert.equal(
  second.minorLeagueSimulation!.processedDates.length,
  2
);
pass("Consecutive playing dates accumulate");

const rest = integrate({
  ...second,
  currentDate: "2027-06-07",
});

assert.deepEqual(
  rest.minorLeagueSimulation!.statistics,
  second.minorLeagueSimulation!.statistics
);
pass("Rest days preserve statistics");

const review = structuredClone(second);

review.currentDate = "2027-06-15";

const prospects = [
  review.players.find(
    p => p.organizationId === 1 &&
      p.position === "SS"
  )!,
  review.players.find(
    p => p.organizationId === 2 &&
      p.position === "SS"
  )!,
];

for (const prospect of prospects) {
  prospect.prospectDevelopmentScore = 85;

  review.minorLeagueSimulation!.statistics =
    review.minorLeagueSimulation!.statistics.filter(
      record => record.playerId !== prospect.id
    );

  review.minorLeagueSimulation!.statistics.push({
    playerId: prospect.id,
    organizationId: prospect.organizationId!,
    level: "AA",
    season: 2027,
    batting: {
      ...createEmptyMinorLeagueBattingStats(),
      games: 60,
      plateAppearances: 250,
      atBats: 220,
      hits: 85,
      doubles: 20,
      triples: 2,
      homeRuns: 15,
      walks: 30,
      strikeouts: 35,
      totalBases: 154,
    },
    pitching: null,
  });
}

const reviewed = integrate(review);

assert.equal(
  reviewed.minorLeagueSimulation!.assignments.find(
    assignment =>
      assignment.playerId === prospects[1].id
  )!.level,
  "AAA"
);
pass("Automatic AI affiliate promotion");

assert.equal(
  reviewed.minorLeagueSimulation!.assignments.find(
    assignment =>
      assignment.playerId === prospects[0].id
  )!.level,
  "AA"
);
pass("Human roster management protected");

assert.deepEqual(
  integrate(reviewed),
  reviewed
);
pass("Repeated integration preserves AI decisions");

const next = integrate({
  ...reviewed,
  season: 2028,
  currentDate: "2027-11-01",
});

assert.equal(
  next.minorLeagueSimulation!.season,
  2028
);
pass("Automatic minor league season rollover");

assert.deepEqual(
  next.minorLeagueSeasonHistory!.archives[0].statistics,
  reviewed.minorLeagueSimulation!.statistics
);
pass("Automatic historical statistics preservation");

assert.deepEqual(
  next.minorLeagueSeasonHistory!.archives[0].affiliateRecords,
  reviewed.minorLeagueSimulation!.affiliateRecords
);
pass("Automatic historical standings preservation");

assert.deepEqual(
  next.minorLeagueSimulation!.statistics,
  []
);
pass("New season statistical reset");

assert.deepEqual(
  next.minorLeagueSimulation!.affiliateRecords,
  []
);
pass("New season standings reset");

assert.deepEqual(next.teams, reviewed.teams);
pass("Organization ownership and payroll preserved");

assert.deepEqual(next.players, reviewed.players);
pass("Player contracts and roster status preserved");

assert.deepEqual(universe, snapshot);
pass("Original franchise unchanged");

assert.deepEqual(
  JSON.parse(JSON.stringify(next)),
  next
);
pass("Multi-season save compatibility");

console.log();
console.log("TESTS PASSED: " + passed + "/19");
console.log("MINOR LEAGUE STATISTICAL INTEGRATION: PASS");
