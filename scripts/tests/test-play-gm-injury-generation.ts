import {
  calculatePlayerInjuryProbability,
  generatePlayerInjury,
} from "../../src/lib/play-gm/generatePlayerInjury";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


const hitter = players[0];
const pitcher = players[13];

const fatigue = createPlayerFatigue(hitter.id);

const exposure = {
  plateAppearances: 4,
  battersFaced: 0,
};

const pitcherExposure = {
  plateAppearances: 0,
  battersFaced: 22,
};

const base = calculatePlayerInjuryProbability(
  hitter, fatigue, exposure
);

assert.ok(base > 0 && base < 0.01);

pass("Baseline injury probability valid");

const tired = {
  ...fatigue,
  fatigue: 90,
};

assert.ok(
  calculatePlayerInjuryProbability(
    hitter, tired, exposure
  ) > base
);

pass("Fatigue increases injury probability");

assert.ok(
  calculatePlayerInjuryProbability(
    { ...hitter, age: 39 },
    fatigue,
    exposure
  ) > base
);

pass("Older players have increased injury risk");

const pitcherFatigue = createPlayerFatigue(
  pitcher.id
);

assert.ok(
  calculatePlayerInjuryProbability(
    pitcher,
    pitcherFatigue,
    pitcherExposure
  ) > base
);

pass("Pitcher injury exposure supported");

assert.ok(
  calculatePlayerInjuryProbability(
    pitcher,
    pitcherFatigue,
    { plateAppearances: 0, battersFaced: 35 }
  ) >
  calculatePlayerInjuryProbability(
    pitcher,
    pitcherFatigue,
    pitcherExposure
  )
);

pass("Higher pitching workload increases injury risk");

assert.equal(
  calculatePlayerInjuryProbability(
    hitter,
    fatigue,
    { plateAppearances: 0, battersFaced: 0 }
  ),
  0
);

pass("Nonparticipating players have no game injury risk");

assert.equal(
  calculatePlayerInjuryProbability(
    { ...hitter, rosterStatus: "injured" },
    fatigue,
    exposure
  ),
  0
);

pass("Existing injured players excluded");

const injury = generatePlayerInjury(
  hitter,
  fatigue,
  exposure,
  "2027-04-01",
  () => 0
);

assert.ok(injury);
assert.equal(injury.playerId, hitter.id);
assert.equal(injury.status, "active");
assert.equal(injury.actualRecoveryDate, null);

pass("Injury record generated");

assert.ok(
  injury.estimatedRecoveryDate > injury.injuryDate
);

pass("Estimated recovery date calculated");

assert.equal(
  generatePlayerInjury(
    hitter,
    fatigue,
    exposure,
    "2027-04-01",
    () => 0.99
  ),
  null
);

pass("Healthy game outcome supported");

assert.equal(
  generatePlayerInjury(
    hitter,
    fatigue,
    exposure,
    "2027-04-02",
    () => 0,
    [injury]
  ),
  null
);

pass("Duplicate active injuries prevented");

assert.throws(() =>
  calculatePlayerInjuryProbability(
    hitter,
    { ...fatigue, fatigue: 101 },
    exposure
  )
);

assert.throws(() =>
  calculatePlayerInjuryProbability(
    hitter,
    fatigue,
    { plateAppearances: -1, battersFaced: 0 }
  )
);

assert.throws(() =>
  generatePlayerInjury(
    hitter,
    fatigue,
    exposure,
    "2027-02-30",
    () => 0
  )
);

pass("Invalid health inputs rejected");

const severeDraws = [0, 0.999, 0.5];

const severe = generatePlayerInjury(
  hitter,
  fatigue,
  exposure,
  "2027-04-01",
  () => severeDraws.shift()!
);

assert.equal(severe?.severity, "season-ending");

pass("Long-term injuries supported");

const random = createSimulationRandom(
  "injury-distribution-test"
);

let injuryCount = 0;
const trials = 100000;

for (let i = 0; i < trials; i++) {
  if (
    generatePlayerInjury(
      hitter,
      fatigue,
      exposure,
      "2027-04-01",
      random
    )
  ) {
    injuryCount++;
  }
}

const observed = injuryCount / trials;

assert.ok(Math.abs(observed - base) < 0.0006);

pass("Simulated injury frequency matches probability");

assert.deepEqual(
  generatePlayerInjury(
    hitter, fatigue, exposure,
    "2027-04-01",
    createSimulationRandom("repeatable-injury")
  ),
  generatePlayerInjury(
    hitter, fatigue, exposure,
    "2027-04-01",
    createSimulationRandom("repeatable-injury")
  )
);

pass("Seeded injury generation reproducible");

console.log("Simulation trials:", trials);
console.log("Injuries generated:", injuryCount);
console.log(
  "Expected injury rate:",
  (base * 100).toFixed(3) + "%"
);
console.log(
  "Observed injury rate:",
  (observed * 100).toFixed(3) + "%"
);

console.log("ALL 15 INJURY GENERATION CHECKS PASSED");
