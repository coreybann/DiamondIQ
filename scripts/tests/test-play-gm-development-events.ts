import {
  calculateDevelopmentEventProbabilities,
  evaluateDevelopmentEvent,
} from "../../src/lib/play-gm/evaluateDevelopmentEvent";

import {
  createPlayerDevelopmentRecord,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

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


const player: GMPlayer = {
  ...players[0],
  age: 22,
  position: "SS",
};

const record = {
  ...createPlayerDevelopmentRecord(
    player,
    universe.season
  ),
  baselineTalent: 45,
  currentTalent: 45,
  potentialTalent: 60,
  careerPeakTalent: 45,
};

const originalPlayer = structuredClone(player);
const originalRecord = structuredClone(record);

const annual =
  calculateDevelopmentEventProbabilities(
    player, record, 365
  );

const veteran =
  calculateDevelopmentEventProbabilities(
    { ...player, age: 37 },
    record,
    365
  );

assert.ok(annual.breakout > veteran.breakout);

pass("Young players have greater breakout probability");

assert.ok(veteran.regression > annual.regression);

pass("Veterans have greater regression probability");

const monthly =
  calculateDevelopmentEventProbabilities(
    player, record, 30
  );

assert.ok(monthly.breakout < annual.breakout);
assert.ok(monthly.regression < annual.regression);

pass("Event probabilities scale with elapsed time");

const pitcher =
  calculateDevelopmentEventProbabilities(
    { ...player, position: "SP" },
    { ...record, role: "pitcher" },
    365
  );

assert.ok(pitcher.breakout > annual.breakout);
assert.ok(pitcher.regression > annual.regression);

pass("Pitchers receive distinct event probabilities");

const prospect =
  calculateDevelopmentEventProbabilities(
    {
      ...player,
      rosterStatus: "minor-league",
      onActiveRoster: false,
    },
    record,
    365
  );

assert.ok(prospect.breakout > annual.breakout);

pass("Minor league prospects receive breakout opportunity");

const breakout = evaluateDevelopmentEvent(
  player, record, 365, () => 0
)!;

assert.equal(breakout.type, "breakout");
assert.ok(breakout.updatedTalent > 45);
assert.ok(breakout.updatedPotential > 60);

pass("Breakouts improve talent and potential");

const regression = evaluateDevelopmentEvent(
  player,
  record,
  365,
  () => annual.breakout + annual.regression / 2
)!;

assert.equal(regression.type, "regression");
assert.ok(regression.updatedTalent < 45);
assert.ok(regression.updatedPotential < 60);

pass("Unexpected regression reduces talent and potential");

assert.equal(
  evaluateDevelopmentEvent(
    player, record, 365, () => 0.99
  ),
  null
);

pass("Most development periods produce no major event");

const exceeded = evaluateDevelopmentEvent(
  player,
  {
    ...record,
    currentTalent: 60,
    potentialTalent: 60,
  },
  365,
  () => 0
)!;

assert.ok(exceeded.updatedTalent > 60);
assert.ok(
  exceeded.updatedPotential >= exceeded.updatedTalent
);

pass("Breakouts can exceed previous potential estimates");

const ceiling = evaluateDevelopmentEvent(
  player,
  {
    ...record,
    currentTalent: 79,
    potentialTalent: 80,
  },
  365,
  () => 0
)!;

assert.equal(ceiling.updatedTalent, 80);
assert.equal(ceiling.updatedPotential, 80);

pass("Breakout ratings respect maximum talent");

const floor = evaluateDevelopmentEvent(
  player,
  {
    ...record,
    currentTalent: 21,
    potentialTalent: 21,
  },
  365,
  () => annual.breakout + annual.regression / 2
)!;

assert.equal(floor.updatedTalent, 20);
assert.ok(floor.updatedPotential >= 20);

pass("Regression ratings respect minimum talent");

assert.equal(
  evaluateDevelopmentEvent(
    player, record, 0, () => {
      throw new Error("Unexpected random draw.");
    }
  ),
  null
);

assert.equal(
  evaluateDevelopmentEvent(
    { ...player, age: null },
    record,
    365,
    () => 0
  ),
  null
);

assert.equal(
  evaluateDevelopmentEvent(
    player,
    { ...record, currentTalent: null },
    365,
    () => 0
  ),
  null
);

pass("Unsupported development events safely skipped");

assert.throws(() =>
  evaluateDevelopmentEvent(
    player, record, -1, () => 0
  )
);

assert.throws(() =>
  evaluateDevelopmentEvent(
    player, record, 365, () => 1
  )
);

assert.throws(() =>
  evaluateDevelopmentEvent(
    player,
    { ...record, playerId: -1 },
    365,
    () => 0
  )
);

pass("Invalid development event inputs rejected");

const first = evaluateDevelopmentEvent(
  player,
  record,
  365,
  createSimulationRandom("development-event")
);

const second = evaluateDevelopmentEvent(
  player,
  record,
  365,
  createSimulationRandom("development-event")
);

assert.deepEqual(first, second);

pass("Seeded development events reproducible");

const random =
  createSimulationRandom("development-event-frequency");

const trials = 100000;

let breakouts = 0;
let regressions = 0;

for (let i = 0; i < trials; i++) {
  const event = evaluateDevelopmentEvent(
    player, record, 365, random
  );

  if (event?.type === "breakout") breakouts++;
  if (event?.type === "regression") regressions++;
}

assert.ok(
  Math.abs(
    breakouts / trials - annual.breakout
  ) < 0.01
);

assert.ok(
  Math.abs(
    regressions / trials - annual.regression
  ) < 0.01
);

pass("Simulated event frequencies match model probabilities");

assert.deepEqual(player, originalPlayer);
assert.deepEqual(record, originalRecord);

pass("Original player and development record preserved");

console.log(
  "Expected annual breakout rate:",
  (annual.breakout * 100).toFixed(2) + "%"
);

console.log(
  "Observed breakout rate:",
  (breakouts / trials * 100).toFixed(2) + "%"
);

console.log(
  "Expected annual regression rate:",
  (annual.regression * 100).toFixed(2) + "%"
);

console.log(
  "Observed regression rate:",
  (regressions / trials * 100).toFixed(2) + "%"
);

console.log("ALL 16 DEVELOPMENT EVENT CHECKS PASSED");
