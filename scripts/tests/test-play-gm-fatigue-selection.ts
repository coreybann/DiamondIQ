import {
  applySimulationFatigue,
} from "../../src/lib/play-gm/applySimulationFatigue";

import {
  initializePlayerHealth,
} from "../../src/lib/play-gm/initializePlayerHealth";

import {
  getSimulationPerformanceProfile,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  buildSimulationGameTeam,
} from "../../src/lib/play-gm/buildSimulationGameTeam";

import {
  adjustPerformanceForFatigue,
} from "../../src/lib/play-gm/adjustPerformanceForFatigue";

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
  applySimulationFatigue(universe, profiles),
  profiles
);

pass("Legacy saves retain original performance profiles");

const healthy = initializePlayerHealth(universe);

const freshProfiles = applySimulationFatigue(
  healthy, profiles
);

assert.deepEqual(freshProfiles, profiles);

pass("Fresh players retain baseline performance");

const baseline = buildSimulationGameTeam(
  healthy, games[0], 1, profiles
);

const tired = structuredClone(healthy);

const hitterId = baseline.lineup[0].playerId;
const pitcherId = baseline.startingPitcher.playerId;

tired.playerHealth!.fatigue.find(
  row => row.playerId === hitterId
)!.fatigue = 90;

tired.playerHealth!.fatigue.find(
  row => row.playerId === pitcherId
)!.fatigue = 90;

const adjusted = applySimulationFatigue(
  tired, profiles
);

const originalHitter =
  getSimulationPerformanceProfile(
    profiles, hitterId, "hitting"
  );

const originalPitcher =
  getSimulationPerformanceProfile(
    profiles, pitcherId, "pitching"
  );

assert.deepEqual(
  adjusted.hitting.get(hitterId),
  adjustPerformanceForFatigue(
    originalHitter, 90, "hitter"
  )
);

pass("Tired hitter receives adjusted performance");

assert.deepEqual(
  adjusted.pitching.get(pitcherId),
  adjustPerformanceForFatigue(
    originalPitcher, 90, "pitcher"
  )
);

pass("Tired pitcher receives adjusted performance");

assert.notEqual(
  adjusted.hitting,
  profiles.hitting
);

assert.notEqual(
  adjusted.pitching,
  profiles.pitching
);

pass("Adjusted profiles use independent maps");

const selected = buildSimulationGameTeam(
  tired, games[0], 1, profiles
);

assert.equal(selected.lineup.length, 9);

assert.equal(
  new Set(
    selected.lineup.map(row => row.playerId)
  ).size,
  9
);

pass("Fatigue-aware lineup remains valid");

for (const hitter of selected.lineup) {
  assert.deepEqual(
    hitter,
    getSimulationPerformanceProfile(
      adjusted,
      hitter.playerId,
      "hitting"
    )
  );
}

pass("Selected hitters carry adjusted game probabilities");

for (const pitcher of [
  selected.startingPitcher,
  ...selected.bullpen,
]) {
  assert.deepEqual(
    pitcher,
    getSimulationPerformanceProfile(
      adjusted,
      pitcher.playerId,
      "pitching"
    )
  );
}

pass("Selected pitchers carry adjusted game probabilities");

const duplicate = structuredClone(tired);

duplicate.playerHealth!.fatigue.push(
  duplicate.playerHealth!.fatigue[0]
);

assert.throws(() =>
  applySimulationFatigue(duplicate, profiles)
);

pass("Duplicate fatigue records rejected");

const invalid = structuredClone(tired);

invalid.playerHealth!.fatigue[0].fatigue = 101;

assert.throws(() =>
  applySimulationFatigue(invalid, profiles)
);

pass("Invalid fatigue records rejected");

assert.deepEqual(
  getSimulationPerformanceProfile(
    profiles, hitterId, "hitting"
  ),
  originalHitter
);

assert.deepEqual(
  getSimulationPerformanceProfile(
    profiles, pitcherId, "pitching"
  ),
  originalPitcher
);

pass("Original performance data preserved");

assert.deepEqual(universe, original);

pass("Original universe unchanged");

console.log("ALL 12 FATIGUE SELECTION CHECKS PASSED");
