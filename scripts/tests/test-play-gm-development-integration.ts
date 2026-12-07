import {
  applySimulationDevelopment,
} from "../../src/lib/play-gm/applySimulationDevelopment";

import {
  initializePlayerDevelopment,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

import {
  integrateFranchiseGameSimulation,
} from "../../src/lib/play-gm/integrateFranchiseGameSimulation";

import {
  LEAGUE_AVERAGE_RATES,
  validateOutcomeRates,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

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


const original = structuredClone(universe);

assert.equal(
  applySimulationDevelopment(
    universe,
    profiles
  ),
  profiles
);

pass("Existing saves without development remain compatible");

const initialized =
  initializePlayerDevelopment(universe);

const hitter = initialized.players.find(
  player =>
    !["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase())
)!;

const pitcher = initialized.players.find(
  player =>
    ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase())
)!;

for (const player of [hitter, pitcher]) {
  const record =
    initialized.playerDevelopment!.records.find(
      item => item.playerId === player.id
    )!;

  record.baselineTalent = 50;
  record.currentTalent = 60;
  record.potentialTalent = 70;
  record.careerPeakTalent = 60;
  record.ratingSource = "observed";
}

const testProfiles = {
  ...profiles,
  hitting: new Map(profiles.hitting),
  pitching: new Map(profiles.pitching),
};

testProfiles.hitting.set(hitter.id, {
  playerId: hitter.id,
  sampleSize: 600,
  source: "observed",
  rates: { ...LEAGUE_AVERAGE_RATES },
});

testProfiles.pitching.set(pitcher.id, {
  playerId: pitcher.id,
  sampleSize: 600,
  source: "observed",
  rates: { ...LEAGUE_AVERAGE_RATES },
});

const profileSnapshot =
  structuredClone(testProfiles);

const adjusted = applySimulationDevelopment(
  initialized,
  testProfiles
);

assert.ok(
  adjusted.hitting.get(hitter.id)!
    .rates["home-run"] >
  LEAGUE_AVERAGE_RATES["home-run"]
);

pass("Hitter development affects simulation profiles");

assert.ok(
  adjusted.pitching.get(pitcher.id)!
    .rates.strikeout >
  LEAGUE_AVERAGE_RATES.strikeout
);

pass("Pitcher development affects simulation profiles");

assert.ok(
  adjusted.pitching.get(pitcher.id)!
    .rates["home-run"] <
  LEAGUE_AVERAGE_RATES["home-run"]
);

pass("Pitcher development improves run prevention");

const fallbackProfiles = {
  ...testProfiles,
  hitting: new Map(testProfiles.hitting),
};

fallbackProfiles.hitting.delete(hitter.id);

const fallback =
  applySimulationDevelopment(
    initialized,
    fallbackProfiles
  );

assert.ok(
  fallback.hitting.has(hitter.id)
);

pass("Developed prospects receive adjusted fallback profiles");

for (
  const profile of [
    ...adjusted.hitting.values(),
    ...adjusted.pitching.values(),
  ]
) {
  validateOutcomeRates(profile.rates);
}

pass("Adjusted simulation probabilities remain valid");

assert.deepEqual(
  testProfiles,
  profileSnapshot
);

pass("Original simulation profiles preserved");

assert.deepEqual(
  applySimulationDevelopment(
    initialized,
    testProfiles
  ),
  adjusted
);

pass("Development adjustments do not compound across games");

const idleUniverse: GMUniverse = {
  ...initialized,
  gameSimulation: {
    season: initialized.season,
    modelVersion: 1,
    scheduleSource: "simulated",
    games: [],
    lastSimulatedDate: null,
  },
};

const idleResult =
  integrateFranchiseGameSimulation(
    idleUniverse,
    {
      franchiseSeed: "development-integration",
      profiles: testProfiles,
    }
  );

assert.ok(idleResult.developmentSummary);

assert.ok(
  idleResult.universe.playerDevelopment
);

pass("Calendar integration initializes development without games");

const advanced =
  integrateFranchiseGameSimulation(
    {
      ...idleResult.universe,
      currentDate: "2027-04-25",
    },
    {
      franchiseSeed: "development-integration",
      profiles: testProfiles,
    }
  );

assert.equal(
  advanced.developmentSummary!.roundCompleted,
  true
);

assert.ok(
  advanced.developmentSummary!.playersProcessed > 0
);

pass("Calendar automatically processes scheduled development");

const repeated =
  integrateFranchiseGameSimulation(
    advanced.universe,
    {
      franchiseSeed: "development-integration",
      profiles: testProfiles,
    }
  );

assert.equal(
  repeated.developmentSummary!.roundCompleted,
  false
);

pass("Calendar integration prevents duplicate development rounds");

assert.deepEqual(
  advanced.universe.players,
  idleUniverse.players
);

assert.deepEqual(
  advanced.universe.teams,
  idleUniverse.teams
);

assert.deepEqual(universe, original);

pass("Calendar development preserves ownership and finances");

console.log(
  "Automatically processed players:",
  advanced.developmentSummary!.playersProcessed
);

console.log("ALL 12 DEVELOPMENT INTEGRATION CHECKS PASSED");
