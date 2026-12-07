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

const first = simulate(universe);

assert.equal(first.processed, true);
pass("Daily simulation processed");

assert.equal(first.affiliatesSimulated, 2);
pass("Occupied affiliates simulated");

assert.ok(first.hittersSimulated >= 18);
pass("Hitting performances generated");

assert.ok(first.pitchersSimulated >= 2);
pass("Pitching performances generated");

assert.equal(first.pitchingOuts, 54);
pass("Affiliate pitching workloads accumulated");

const state = first.universe.minorLeagueSimulation!;

assert.equal(state.lastSimulatedDate, dates[0]);
assert.deepEqual(state.processedDates, [dates[0]]);
pass("Processed date persisted");

assert.ok(state.statistics.length > 0);
pass("Player statistics persisted");

assert.ok(
  state.statistics.every(
    record =>
      record.season === 2027 &&
      record.level === "AA" &&
      [1, 2].includes(record.organizationId)
  )
);
pass("Season and affiliate identities preserved");

assert.equal(
  state.statistics.reduce(
    (sum, record) =>
      sum + (record.batting?.plateAppearances ?? 0),
    0
  ),
  first.plateAppearances
);
pass("Daily batting totals reconcile");

assert.equal(
  state.statistics.reduce(
    (sum, record) =>
      sum + (record.pitching?.outsRecorded ?? 0),
    0
  ),
  first.pitchingOuts
);
pass("Daily pitching totals reconcile");

assert.deepEqual(
  simulate(universe),
  first
);
pass("Deterministic franchise simulation");

const repeated = simulate(first.universe);

assert.equal(repeated.processed, false);
assert.deepEqual(
  repeated.universe,
  first.universe
);
pass("Duplicate date cannot inflate statistics");

const second = simulate({
  ...first.universe,
  currentDate: dates[1],
});

assert.equal(second.processed, true);

assert.equal(
  second.universe.minorLeagueSimulation!
    .processedDates.length,
  2
);
pass("Subsequent playing date processed");

assert.equal(
  second.universe.minorLeagueSimulation!
    .statistics.reduce(
      (sum, record) =>
        sum + (record.batting?.plateAppearances ?? 0),
      0
    ),
  first.plateAppearances + second.plateAppearances
);
pass("Multi-day batting accumulation");

assert.equal(
  second.universe.minorLeagueSimulation!
    .statistics.reduce(
      (sum, record) =>
        sum + (record.pitching?.outsRecorded ?? 0),
      0
    ),
  108
);
pass("Multi-day pitching accumulation");

const monday = simulate({
  ...second.universe,
  currentDate: "2027-06-07",
});

assert.equal(monday.processed, false);

assert.deepEqual(
  monday.universe.minorLeagueSimulation!.statistics,
  second.universe.minorLeagueSimulation!.statistics
);
pass("Rest days do not generate statistics");

const offseason = simulate({
  ...second.universe,
  currentDate: "2027-11-01",
});

assert.equal(offseason.processed, false);
pass("Offseason simulation blocked");

const tracked = state.statistics.find(
  record => record.batting !== null
)!;

const lookup = getMinorLeaguePlayerStatistics(
  first.universe,
  tracked.playerId
);

assert.ok(lookup.length > 0);
pass("Individual player statistics lookup");

lookup[0].batting!.hits = 99999;

assert.notEqual(
  getMinorLeaguePlayerStatistics(
    first.universe,
    tracked.playerId
  )[0].batting!.hits,
  99999
);
pass("Statistics lookup protects saved data");

const transferred = structuredClone(first.universe);

transferred.currentDate = dates[1];

const movedPlayer = transferred.players.find(
  p => p.id === tracked.playerId
)!;

const oldTeam = movedPlayer.organizationId!;
const newTeam = oldTeam === 1 ? 2 : 1;

movedPlayer.organizationId = newTeam;
movedPlayer.prospectDevelopmentScore = 100;

transferred.teams.find(
  team => team.id === oldTeam
)!.playerIds =
  transferred.teams.find(
    team => team.id === oldTeam
  )!.playerIds.filter(id => id !== movedPlayer.id);

transferred.teams.find(
  team => team.id === newTeam
)!.playerIds.push(movedPlayer.id);

const afterTrade = simulate(transferred);

const tradeStats = getMinorLeaguePlayerStatistics(
  afterTrade.universe,
  movedPlayer.id
);

assert.ok(
  tradeStats.some(
    record => record.organizationId === oldTeam
  )
);

assert.ok(
  tradeStats.some(
    record => record.organizationId === newTeam
  )
);
pass("Traded player retains separate organization statistics");

const promoted = structuredClone(first.universe);

promoted.currentDate = dates[1];

const promotedPlayer = promoted.players.find(
  p => p.id === tracked.playerId
)!;

promotedPlayer.onActiveRoster = true;
promotedPlayer.onFortyMan = true;
promotedPlayer.rosterStatus = "active";

const afterPromotion = simulate(promoted);

assert.deepEqual(
  getMinorLeaguePlayerStatistics(
    afterPromotion.universe,
    promotedPlayer.id
  ),
  getMinorLeaguePlayerStatistics(
    first.universe,
    promotedPlayer.id
  )
);
pass("MLB promotion preserves previous minor league statistics");

const levelChange = structuredClone(first.universe);

levelChange.currentDate = dates[1];

levelChange.minorLeagueSimulation!
  .assignments.find(
    a => a.playerId === tracked.playerId
  )!.level = "AAA";

const afterLevelChange = simulate(levelChange);

const levelStats = getMinorLeaguePlayerStatistics(
  afterLevelChange.universe,
  tracked.playerId
);

assert.ok(
  levelStats.some(record => record.level === "AA")
);

assert.ok(
  levelStats.some(record => record.level === "AAA")
);
pass("Competition level statistics remain separate");

assert.throws(() =>
  simulate({
    ...second.universe,
    currentDate: "2027-03-01",
  })
);
pass("Backward simulation rejected");

assert.throws(() =>
  runDailyMinorLeagueSimulation(universe, "")
);
pass("Missing franchise seed rejected");

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

assert.deepEqual(
  JSON.parse(JSON.stringify(second.universe)),
  second.universe
);
pass("Save serialization compatibility");

console.log();
console.log("DAILY SIMULATION SAMPLE:");
console.log("Affiliates:", first.affiliatesSimulated);
console.log("Hitters:", first.hittersSimulated);
console.log("Pitchers:", first.pitchersSimulated);
console.log("PA:", first.plateAppearances);
console.log("Pitching outs:", first.pitchingOuts);
console.log();
console.log("TESTS PASSED: " + passed + "/26");
console.log("MINOR LEAGUE DAILY SIMULATION: PASS");
