import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  buildPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import {
  buildSimulationGameTeam,
} from "../../src/lib/play-gm/buildSimulationGameTeam";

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

const players: GMPlayer[] = positions.map(
  (position, i) => ({
    id: i + 1,
    name: "Player " + (i + 1),
    age: 27,
    position,
    bats: "R",
    throws: "R",
    organizationId: 1,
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

const game: GMScheduledGame = {
  id: "lineup-game",
  season: 2027,
  date: "2027-03-25",
  gameType: "regular-season",
  homeTeamId: 1,
  awayTeamId: 2,
  status: "scheduled",
  gameNumber: 1,
  scheduledInnings: 9,
  source: "simulated",
  result: null,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: game.date,
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, i) => ({
      id: i + 1,
      name: "Team " + (i + 1),
      abbreviation: "T" + (i + 1),
      playerIds: i === 0
        ? players.map(player => player.id)
        : [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games: [game],
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};

const original = structuredClone(universe);

const first = buildSimulationGameTeam(
  universe, game, 1, profiles
);

assert.equal(first.lineup.length, 9);
assert.equal(
  new Set(first.lineup.map(row => row.playerId)).size,
  9
);

pass("Nine unique starting hitters selected");

const selectedPositions = first.lineup.map(
  row => players.find(
    player => player.id === row.playerId
  )!.position
);

for (const position of [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF",
]) {
  assert.ok(selectedPositions.includes(position));
}

pass("Required defensive positions covered");

assert.equal(first.startingPitcher.playerId, 14);

pass("Starting pitcher selected");

assert.equal(first.bullpen.length, 8);

assert.ok(first.bullpen.every(
  player => player.playerId >= 19
));

pass("Starting rotation excluded from bullpen");

const rotationUniverse = structuredClone(universe);

const starters: number[] = [];

for (let i = 0; i < 6; i++) {
  const input = buildSimulationGameTeam(
    rotationUniverse, game, 1, profiles
  );

  starters.push(input.startingPitcher.playerId);

  rotationUniverse.gameSimulation!.games.push({
    ...game,
    id: "previous-" + i,
    date: "2027-03-" + String(10 + i),
    status: "completed",
    result: {
      homeRuns: 5,
      awayRuns: 3,
      innings: 9,
      winningTeamId: 1,
      losingTeamId: 2,
      completedDate: "2027-03-" + String(10 + i),
    },
  });
}

assert.deepEqual(
  starters,
  [14, 15, 16, 17, 18, 14]
);

pass("Five-man rotation cycles correctly");

profiles.hitting.set(
  10,
  buildPerformanceProfile(
    10,
    {
      plateAppearances: 600,
      strikeouts: 80,
      walks: 90,
      hitByPitch: 5,
      hits: 180,
      doubles: 35,
      triples: 5,
      homeRuns: 40,
    }
  )
);

const upgraded = buildSimulationGameTeam(
  universe, game, 1, profiles
);

assert.ok(upgraded.lineup.some(
  player => player.playerId === 10
));

assert.equal(upgraded.lineup[0].playerId, 10);

pass("Superior hitter prioritized using performance data");

const injured = structuredClone(universe);

injured.players[9].rosterStatus = "injured";

const injuryLineup = buildSimulationGameTeam(
  injured, game, 1, profiles
);

assert.ok(!injuryLineup.lineup.some(
  player => player.playerId === 10
));

pass("Injured players excluded");

const inactive = structuredClone(universe);

inactive.players[9].onActiveRoster = false;
inactive.players[9].rosterStatus = "40-man";

const inactiveLineup = buildSimulationGameTeam(
  inactive, game, 1, profiles
);

assert.ok(!inactiveLineup.lineup.some(
  player => player.playerId === 10
));

pass("Inactive players excluded");

const spring = structuredClone(universe);

spring.springTraining = {
  season: 2027,
  startDate: "2027-02-15",
  endDate: "2027-03-25",
  status: "active",
  camps: [{
    teamId: 1,
    openingDayRosterFinalized: false,
    roster: players.map(player => ({
      playerId: player.id,
      teamId: 1,
      invitationType: "forty-man",
      status: "in-camp",
      invitationDate: "2027-02-15",
      decisionDate: null,
    })),
  }],
};

for (const player of spring.players) {
  player.onActiveRoster = false;
  player.rosterStatus = "40-man";
}

const springLineup = buildSimulationGameTeam(
  spring,
  { ...game, gameType: "spring-training" },
  1,
  profiles
);

assert.equal(springLineup.lineup.length, 9);

pass("Spring Training camp roster supported");

spring.springTraining.camps[0].roster[9].status =
  "optioned";

const reducedCamp = buildSimulationGameTeam(
  spring,
  { ...game, gameType: "spring-training" },
  1,
  profiles
);

assert.ok(!reducedCamp.lineup.some(
  player => player.playerId === 10
));

pass("Optioned camp players excluded");

const incomplete = structuredClone(universe);

incomplete.players = incomplete.players.filter(
  player => player.position !== "C"
);

const emergencyLineup = buildSimulationGameTeam(
  incomplete, game, 1, profiles
);

assert.equal(emergencyLineup.lineup.length, 9);
assert.equal(new Set(
  emergencyLineup.lineup.map(player => player.playerId)
).size, 9);

pass("Missing natural catcher permits emergency replacement");

const missingSecond = structuredClone(universe);

for (const player of missingSecond.players) {
  if (player.position === "2B") {
    player.position = "1B";
  }
}

const secondBaseFallback = buildSimulationGameTeam(
  missingSecond, game, 1, profiles
);

assert.equal(secondBaseFallback.lineup.length, 9);
assert.equal(new Set(
  secondBaseFallback.lineup.map(player => player.playerId)
).size, 9);

pass("Missing natural second baseman permits emergency replacement");

const shortage = structuredClone(universe);

for (const player of shortage.players) {
  if (
    player.organizationId === 1 &&
    !["P", "SP", "RP", "CP"].includes(player.position)
  ) {
    player.rosterStatus = "injured";
  }
}

assert.throws(() =>
  buildSimulationGameTeam(shortage, game, 1, profiles),
  /fewer than nine eligible hitters/
);

pass("Genuine hitter shortage still blocks simulation");

assert.throws(() =>
  buildSimulationGameTeam(
    universe, game, 3, profiles
  )
);

pass("Nonparticipating organization rejected");

assert.deepEqual(universe, original);

pass("Original universe unchanged");

console.log("ALL GAME LINEUP CHECKS PASSED");
