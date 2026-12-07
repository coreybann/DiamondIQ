import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "../../src/lib/play-gm/manageMinorLeagueAssignments";

import {
  allocateMinorLeaguePlayingTime,
  isMinorLeaguePlayerAvailable,
} from "../../src/lib/play-gm/allocateMinorLeaguePlayingTime";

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
  position: string
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age: 23,
    position,
    bats: "R",
    throws: "R",
    organizationId: 1,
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

const players = [
  ...Array.from(
    { length: 13 },
    (_, i) => player(i + 101, "SS")
  ),
  ...Array.from(
    { length: 5 },
    (_, i) => player(i + 201, "SP")
  ),
  ...Array.from(
    { length: 7 },
    (_, i) => player(i + 301, "RP")
  ),
];

const dates = getMinorLeaguePlayingDays(2027, "AA");

const universe: GMUniverse =
  synchronizeMinorLeagueAssignments({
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
        playerIds:
          i === 0 ? players.map(p => p.id) : [],
        payrollMillions: 0,
        payrollKnown: false,
      })
    ),
    players,
    transactions: [],
  });

const snapshot = structuredClone(universe);

const allocate = (world: GMUniverse) =>
  allocateMinorLeaguePlayingTime(
    world, 1, "AA", "test-franchise"
  );

const daily = allocate(universe);

assert.ok(daily.length > 0);
pass("Affiliate playing time allocated");

assert.equal(
  daily.filter(p => p.plateAppearances >= 3).length,
  9
);
pass("Nine regular lineup positions");

assert.ok(
  daily.filter(p => p.plateAppearances > 0).length <= 13
);
pass("Bench appearances limited");

assert.equal(
  daily.filter(p => p.started).length,
  1
);
pass("One starting pitcher");

assert.ok(
  daily.find(p => p.started)!.pitchingOuts >= 12
);
pass("Realistic starting pitcher workload");

assert.equal(
  daily.reduce((sum, p) => sum + p.pitchingOuts, 0),
  27
);
pass("Complete affiliate pitching workload");

assert.ok(
  daily.filter(
    p => p.pitchingOuts > 0 && !p.started
  ).every(p => p.pitchingOuts <= 6)
);
pass("Relief workload limits");

assert.equal(
  new Set(daily.map(p => p.playerId)).size,
  daily.length
);
pass("No duplicate player appearances");

assert.deepEqual(daily, allocate(universe));
pass("Deterministic playing time");

const starters = new Set<number>();

for (const date of dates.slice(0, 5)) {
  const result = allocate({
    ...universe,
    currentDate: date,
  });

  starters.add(
    result.find(p => p.started)!.playerId
  );
}

assert.equal(starters.size, 5);
pass("Five-man rotation");

const injured = structuredClone(universe);

const injuredId = daily.find(p => p.started)!.playerId;

injured.players.find(
  p => p.id === injuredId
)!.rosterStatus = "injured";

const injuredResult = allocate(injured);

assert.ok(
  !injuredResult.some(p => p.playerId === injuredId)
);
pass("Injured pitcher excluded");

assert.equal(
  injuredResult.reduce(
    (sum, p) => sum + p.pitchingOuts, 0
  ),
  27
);
pass("Bullpen covers unavailable starter");

const injuredHitter = structuredClone(universe);

const hitterId = daily.find(
  p => p.plateAppearances >= 3
)!.playerId;

injuredHitter.players.find(
  p => p.id === hitterId
)!.rosterStatus = "injured";

assert.ok(
  !allocate(injuredHitter).some(
    p => p.playerId === hitterId
  )
);
pass("Injured hitter excluded");

assert.equal(
  allocate(injuredHitter).filter(
    p => p.plateAppearances >= 3
  ).length,
  9
);
pass("Available bench player replaces injured hitter");

const active = structuredClone(universe);

active.players[0].onActiveRoster = true;
active.players[0].onFortyMan = true;
active.players[0].rosterStatus = "active";

assert.equal(
  isMinorLeaguePlayerAvailable(
    active, active.players[0]
  ),
  false
);
pass("Active MLB player excluded");

assert.deepEqual(
  allocate({
    ...universe,
    currentDate: "2027-06-07",
  }),
  []
);
pass("Monday rest day");

assert.deepEqual(
  allocate({
    ...universe,
    currentDate: "2027-11-01",
  }),
  []
);
pass("Offseason playing time blocked");

assert.deepEqual(
  allocateMinorLeaguePlayingTime(
    universe, 2, "AA", "test-franchise"
  ),
  []
);
pass("Empty affiliate handled");

assert.deepEqual(
  allocateMinorLeaguePlayingTime(
    universe, 1, "AAA", "test-franchise"
  ),
  []
);
pass("Competition levels isolated");

const shortRoster = structuredClone(universe);

shortRoster.players = shortRoster.players.filter(
  p => p.id === 101 || p.id === 201
);

const shortResult = allocate(shortRoster);

assert.ok(
  shortResult.reduce(
    (sum, p) => sum + p.pitchingOuts, 0
  ) < 27
);
pass("Incomplete roster does not fabricate pitchers");

assert.deepEqual(universe, snapshot);
pass("Original universe unchanged");

console.log();
console.log("TESTS PASSED: " + passed + "/21");
console.log("MINOR LEAGUE PLAYING TIME: PASS");
