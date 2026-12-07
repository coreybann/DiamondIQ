import assert from "node:assert/strict";

import type {
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
} from "../../src/lib/play-gm/minorLeagueSimulationTypes";

import {
  getMinorLeagueCurrentAbility,
  projectMinorLeaguePerformance,
} from "../../src/lib/play-gm/projectMinorLeaguePerformance";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function player(
  overrides: Partial<GMPlayer> = {}
): GMPlayer {
  return {
    id: 101,
    name: "Test Prospect",
    age: 22,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Minor league",
    prospectProjectionScore: 70,
    prospectDevelopmentScore: 55,
    ...overrides,
  };
}

const hitter = player();
const snapshot = structuredClone(hitter);

const aa = projectMinorLeaguePerformance(hitter, "AA");
const aaa = projectMinorLeaguePerformance(hitter, "AAA");
const singleA = projectMinorLeaguePerformance(hitter, "Single-A");

assert.equal(aa.currentAbility, 55);
pass("Current development score prioritized");

assert.equal(aa.relativeAbility, 0);
pass("Competition-adjusted ability");

assert.ok(aa.hitting);
assert.equal(aa.pitching, null);
pass("Position player hitting projection");

assert.ok(
  singleA.hitting!.battingAverage >
  aa.hitting!.battingAverage
);
pass("Lower competition improves batting expectation");

assert.ok(
  aaa.hitting!.battingAverage <
  aa.hitting!.battingAverage
);
pass("Higher competition reduces batting expectation");

assert.ok(
  aaa.hitting!.strikeoutRate >
  aa.hitting!.strikeoutRate
);
pass("Higher competition increases strikeouts");

const elite = projectMinorLeaguePerformance(
  player({ prospectDevelopmentScore: 90 }),
  "AAA"
);

const weak = projectMinorLeaguePerformance(
  player({ prospectDevelopmentScore: 25 }),
  "AAA"
);

assert.ok(
  elite.hitting!.battingAverage >
  weak.hitting!.battingAverage
);
pass("Stronger hitters project better averages");

assert.ok(
  elite.hitting!.homeRunRate >
  weak.hitting!.homeRunRate
);
pass("Stronger hitters project more power");

assert.ok(
  elite.hitting!.walkRate >
  weak.hitting!.walkRate
);
pass("Stronger hitters project more walks");

const pitcher = player({ position: "SP" });

const pitchingAA =
  projectMinorLeaguePerformance(pitcher, "AA");

const pitchingAAA =
  projectMinorLeaguePerformance(pitcher, "AAA");

assert.ok(pitchingAA.pitching);
assert.equal(pitchingAA.hitting, null);
pass("Pitcher-specific projection");

assert.ok(
  pitchingAAA.pitching!.earnedRunAverage >
  pitchingAA.pitching!.earnedRunAverage
);
pass("Higher competition increases projected ERA");

assert.ok(
  pitchingAAA.pitching!.strikeoutsPerNine <
  pitchingAA.pitching!.strikeoutsPerNine
);
pass("Higher competition reduces pitching strikeouts");

assert.ok(
  pitchingAAA.pitching!.walksPerNine >
  pitchingAA.pitching!.walksPerNine
);
pass("Higher competition increases pitching walks");

for (const position of ["P", "SP", "RP", "CP", "LHP", "RHP"]) {
  assert.ok(
    projectMinorLeaguePerformance(
      player({ position }),
      "AA"
    ).pitching
  );
}
pass("Supported pitching positions");

const twoWay = projectMinorLeaguePerformance(
  player({ position: "TWP" }),
  "AA"
);

assert.ok(twoWay.hitting);
assert.ok(twoWay.pitching);
pass("Two-way player support");

const young = player({
  age: 18,
  prospectDevelopmentScore: null,
  prospectProjectionScore: null,
});

const older = player({
  age: 25,
  prospectDevelopmentScore: null,
  prospectProjectionScore: null,
});

assert.ok(
  getMinorLeagueCurrentAbility(older) >
  getMinorLeagueCurrentAbility(young)
);
pass("Age-based fallback when talent data unavailable");

assert.ok(
  getMinorLeagueCurrentAbility(
    player({
      age: null,
      prospectDevelopmentScore: null,
      prospectProjectionScore: null,
    })
  ) > 0
);
pass("Missing age and talent handled");

assert.ok(
  Number.isFinite(
    getMinorLeagueCurrentAbility(
      player({
        prospectDevelopmentScore: NaN,
        prospectProjectionScore: Infinity,
      })
    )
  )
);
pass("Invalid talent scores handled");

for (const level of GM_MINOR_LEAGUE_LEVELS) {
  for (const score of [0, 20, 50, 80, 100]) {
    const h = projectMinorLeaguePerformance(
      player({ prospectDevelopmentScore: score }),
      level
    ).hitting!;

    const p = projectMinorLeaguePerformance(
      player({
        position: "RP",
        prospectDevelopmentScore: score,
      }),
      level
    ).pitching!;

    assert.ok(
      Object.values(h).every(
        value => Number.isFinite(value) &&
          value >= 0 && value <= 1
      )
    );

    assert.ok(
      Object.values(p).every(
        value => Number.isFinite(value) && value >= 0
      )
    );

    assert.ok(
      h.homeRunRate + h.doubleRate + h.tripleRate <
      h.battingAverage
    );
  }
}
pass("Projection boundaries across all levels");

assert.deepEqual(
  projectMinorLeaguePerformance(hitter, "AA"),
  aa
);
pass("Deterministic projections");

assert.deepEqual(hitter, snapshot);
pass("Original player unchanged");

assert.equal(aa.source, "simulated");
pass("Simulated projection source identified");

console.log();
console.log("TESTS PASSED: " + passed + "/22");
console.log("MINOR LEAGUE PERFORMANCE PROJECTIONS: PASS");
