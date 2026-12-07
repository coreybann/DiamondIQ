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
  rolloverMinorLeagueSeason,
  getMinorLeagueSeasonArchive,
  getMinorLeagueCareerStatistics,
  getMinorLeagueCareerTotals,
} from "../../src/lib/play-gm/minorLeagueSeasonHistory";

const first = simulate(universe);

const completed = simulate({
  ...first.universe,
  currentDate: dates[1],
}).universe;

const previousState =
  completed.minorLeagueSimulation!;

const transition: GMUniverse = {
  ...completed,
  season: 2028,
  currentDate: "2027-11-01",
};

const transitionSnapshot =
  structuredClone(transition);

const next = rolloverMinorLeagueSeason(
  transition
);

const nextState = next.minorLeagueSimulation!;

assert.equal(nextState.season, 2028);
pass("New minor league season initialized");

assert.equal(
  next.minorLeagueSeasonHistory!.archives.length,
  1
);
pass("Completed season archived");

const archive =
  getMinorLeagueSeasonArchive(next, 2027)!;

assert.equal(archive.season, 2027);
assert.equal(archive.archivedDate, "2027-11-01");
pass("Archive season and date preserved");

assert.deepEqual(
  archive.statistics,
  previousState.statistics
);
pass("Completed player statistics preserved");

assert.deepEqual(
  archive.affiliateRecords,
  previousState.affiliateRecords
);
pass("Completed affiliate standings preserved");

assert.deepEqual(
  archive.processedDates,
  previousState.processedDates
);
pass("Completed simulation dates preserved");

assert.deepEqual(nextState.statistics, []);
pass("New season statistics reset");

assert.deepEqual(nextState.affiliateRecords, []);
pass("New season standings reset");

assert.deepEqual(nextState.processedDates, []);
assert.equal(nextState.lastSimulatedDate, null);
pass("New season simulation tracking reset");

assert.equal(
  nextState.assignments.length,
  previousState.assignments.length
);
pass("Existing affiliate assignments retained");

assert.ok(
  nextState.assignments.every(
    assignment =>
      assignment.assignedDate === next.currentDate
  )
);
pass("New season assignment dates initialized");

assert.deepEqual(next.players, completed.players);
assert.deepEqual(next.teams, completed.teams);
assert.deepEqual(next.transactions, completed.transactions);
pass("Players contracts payroll and transactions preserved");

assert.deepEqual(
  rolloverMinorLeagueSeason(next),
  next
);
pass("Repeated rollover is idempotent");

const tracked = archive.statistics.find(
  record => record.batting !== null
)!;

const historical =
  getMinorLeagueCareerStatistics(
    next, tracked.playerId
  );

assert.ok(
  historical.some(record => record.season === 2027)
);
pass("Archived player statistics accessible");

const totals =
  getMinorLeagueCareerTotals(
    next, tracked.playerId
  );

assert.equal(
  totals.batting!.plateAppearances,
  tracked.batting!.plateAppearances
);
pass("Historical batting totals calculated");

const trackedPitcher = archive.statistics.find(
  record => record.pitching !== null
)!;

const pitcherTotals =
  getMinorLeagueCareerTotals(
    next, trackedPitcher.playerId
  );

assert.equal(
  pitcherTotals.pitching!.outsRecorded,
  trackedPitcher.pitching!.outsRecorded
);
pass("Historical pitching totals calculated");

const newDates =
  getMinorLeaguePlayingDays(2028, "AA");

const newSeason = simulate({
  ...next,
  currentDate: newDates[0],
}).universe;

const newHitter =
  newSeason.minorLeagueSimulation!
    .statistics.find(
      record =>
        record.batting !== null &&
        archive.statistics.some(
          old =>
            old.playerId === record.playerId &&
            old.batting !== null
        )
    )!;

const combined =
  getMinorLeagueCareerTotals(
    newSeason, newHitter.playerId
  );

assert.deepEqual(combined.seasons, [2027, 2028]);
pass("Career statistics span multiple seasons");

const expectedPA = archive.statistics
  .filter(
    record => record.playerId === newHitter.playerId
  )
  .reduce(
    (sum, record) =>
      sum + (record.batting?.plateAppearances ?? 0),
    0
  ) + newHitter.batting!.plateAppearances;

assert.equal(
  combined.batting!.plateAppearances,
  expectedPA
);
pass("Career totals combine historical and current statistics");

assert.equal(
  combined.battingRates!.avg,
  combined.batting!.hits /
    combined.batting!.atBats
);
pass("Career rates calculated from cumulative totals");

const thirdSeason =
  rolloverMinorLeagueSeason({
    ...newSeason,
    season: 2029,
    currentDate: "2028-11-01",
  });

assert.deepEqual(
  thirdSeason.minorLeagueSeasonHistory!
    .archives.map(record => record.season),
  [2027, 2028]
);
pass("Multiple completed seasons preserved");

const protectedSnapshot =
  structuredClone(next);

archive.statistics[0].playerId = 999999;
historical[0].playerId = 999999;

assert.deepEqual(next, protectedSnapshot);
pass("Historical lookups protect stored data");

const missing =
  getMinorLeagueCareerTotals(next, 999999);

assert.deepEqual(missing.seasons, []);
assert.equal(missing.batting, null);
assert.equal(missing.pitching, null);
pass("Unknown player career handled");

assert.throws(() =>
  rolloverMinorLeagueSeason({
    ...completed,
    season: 2029,
  })
);
pass("Skipped season transition rejected");

assert.throws(() =>
  rolloverMinorLeagueSeason({
    ...completed,
    season: 2026,
  })
);
pass("Backward season transition rejected");

const legacy = rolloverMinorLeagueSeason({
  ...universe,
  season: 2028,
  currentDate: "2027-11-01",
});

assert.equal(
  legacy.minorLeagueSimulation!.season,
  2028
);
pass("Legacy save without simulation state supported");

assert.deepEqual(
  transition,
  transitionSnapshot
);
pass("Original universe unchanged");

assert.deepEqual(
  JSON.parse(JSON.stringify(thirdSeason)),
  thirdSeason
);
pass("Multi-season save serialization compatibility");

console.log();
console.log("TESTS PASSED: " + passed + "/27");
console.log("MINOR LEAGUE CAREER AND SEASON HISTORY: PASS");
