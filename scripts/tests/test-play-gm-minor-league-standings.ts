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
  getMinorLeagueStandings,
  getMinorLeagueBattingLeaderboard,
  getMinorLeaguePitchingLeaderboard,
  updateMinorLeagueAffiliateStandings,
} from "../../src/lib/play-gm/minorLeagueStandings";

const first = simulate(universe);

const standings =
  getMinorLeagueStandings(first.universe, "AA");

assert.equal(standings.length, 2);
pass("Affiliate standings initialized");

assert.ok(
  standings.every(record => record.games === 1)
);
pass("One standings game per paired affiliate");

assert.equal(
  standings.reduce((sum, r) => sum + r.wins, 0),
  1
);

assert.equal(
  standings.reduce((sum, r) => sum + r.losses, 0),
  1
);
pass("League wins and losses reconcile");

assert.equal(
  standings.reduce((sum, r) => sum + r.runsScored, 0),
  standings.reduce((sum, r) => sum + r.runsAllowed, 0)
);
pass("League run totals reconcile");

assert.equal(standings[0].winningPercentage, 1);
assert.equal(standings[1].winningPercentage, 0);
pass("Winning percentages calculated");

assert.equal(standings[0].rank, 1);
assert.equal(standings[1].rank, 2);
pass("Standings ranked correctly");

assert.equal(standings[0].gamesBehind, 0);
assert.equal(standings[1].gamesBehind, 1);
pass("Games behind calculated");

assert.ok(
  standings.every(
    r => r.runDifferential === r.runsScored - r.runsAllowed
  )
);
pass("Run differentials calculated");

assert.deepEqual(
  getMinorLeagueStandings(first.universe, "AAA"),
  []
);
pass("Competition standings isolated");

const second = simulate({
  ...first.universe,
  currentDate: dates[1],
});

const secondStandings =
  getMinorLeagueStandings(second.universe, "AA");

assert.ok(
  secondStandings.every(record => record.games === 2)
);
pass("Standings accumulate across dates");

assert.deepEqual(
  simulate(second.universe).universe,
  second.universe
);
pass("Repeated date cannot duplicate standings");

assert.deepEqual(
  updateMinorLeagueAffiliateStandings(
    second.universe,
    second.universe,
    "test-franchise"
  ),
  second.universe
);
pass("Direct repeated standings update blocked");

assert.deepEqual(
  simulate(universe),
  first
);
pass("Deterministic affiliate results");

const batting =
  getMinorLeagueBattingLeaderboard(
    second.universe, "AA"
  );

assert.ok(batting.length > 0);
pass("Batting leaderboard generated");

assert.ok(
  batting.every(
    (record, i) =>
      i === 0 ||
      (batting[i - 1].ops ?? -1) >=
      (record.ops ?? -1)
  )
);
pass("Batting leaderboard ranked by OPS");

assert.deepEqual(
  getMinorLeagueBattingLeaderboard(
    second.universe, "AA", 100
  ),
  []
);
pass("Minimum plate appearance qualification");

const pitching =
  getMinorLeaguePitchingLeaderboard(
    second.universe, "AA"
  );

assert.ok(pitching.length > 0);
pass("Pitching leaderboard generated");

assert.ok(
  pitching.every(
    (record, i) =>
      i === 0 ||
      (pitching[i - 1].era ?? Infinity) <=
      (record.era ?? Infinity)
  )
);
pass("Pitching leaderboard ranked by ERA");

assert.deepEqual(
  getMinorLeaguePitchingLeaderboard(
    second.universe, "AA", 100
  ),
  []
);
pass("Minimum pitching workload qualification");

assert.deepEqual(
  getMinorLeagueBattingLeaderboard(
    second.universe, "AAA"
  ),
  []
);
pass("Leaderboard competition levels isolated");

const savedSnapshot =
  structuredClone(second.universe);

batting[0].statistics.hits = 99999;
pitching[0].statistics.strikeouts = 99999;
secondStandings[0].wins = 99999;

assert.deepEqual(second.universe, savedSnapshot);
pass("Leaderboard and standings lookups protect saved data");

const rest = simulate({
  ...second.universe,
  currentDate: "2027-06-07",
});

assert.deepEqual(
  rest.universe.minorLeagueSimulation!.affiliateRecords,
  second.universe.minorLeagueSimulation!.affiliateRecords
);
pass("Rest days preserve standings");

const singleAffiliate = structuredClone(universe);

singleAffiliate.players =
  singleAffiliate.players.filter(
    p => p.organizationId === 1
  );

singleAffiliate.teams.forEach(team => {
  if (team.id !== 1) team.playerIds = [];
});

const unpaired = simulate(singleAffiliate);

assert.deepEqual(
  getMinorLeagueStandings(unpaired.universe, "AA"),
  []
);
pass("Unpaired affiliate does not fabricate opponent");

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

console.log();
console.log("STANDINGS SAMPLE:");

for (const record of getMinorLeagueStandings(
  second.universe, "AA"
)) {
  console.log(
    "Organization " + record.organizationId +
    ": " + record.wins + "-" + record.losses +
    " | PCT " + record.winningPercentage.toFixed(3) +
    " | GB " + record.gamesBehind
  );
}

console.log();
console.log("TESTS PASSED: " + passed + "/24");
console.log("MINOR LEAGUE STANDINGS AND LEADERBOARDS: PASS");
