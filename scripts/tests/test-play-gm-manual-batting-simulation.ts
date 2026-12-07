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


import {
  buildSimulationGameTeam,
  buildSimulationGameMatchup,
} from "../../src/lib/play-gm/buildSimulationGameTeam";

import {
  updateTeamBattingLineup,
} from "../../src/lib/play-gm/updateTeamBattingLineup";

import {
  updateTeamManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

import type {
  GMBattingLineup,
  GMDefensivePosition,
} from "../../src/lib/play-gm/teamLineupTypes";

const battingGame = games.find(
  game => game.gameType === "regular-season"
)!;

assert.ok(battingGame);

const battingTeamId = battingGame.homeTeamId;
const opposingTeamId = battingGame.awayTeamId;

const baseline = buildSimulationGameTeam(
  universe, battingGame, battingTeamId, profiles
);

const manualBattingPositions: GMDefensivePosition[] = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
];

const availableHitters = universe.players.filter(
  player =>
    player.organizationId === battingTeamId &&
    player.onActiveRoster &&
    player.onFortyMan &&
    player.rosterStatus === "active" &&
    !["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
);

assert.ok(availableHitters.length >= 9);

const rightLineup: GMBattingLineup = {
  opponentHand: "R",
  slots: baseline.lineup.map((profile, index) => ({
    battingOrder: 9 - index,
    playerId: profile.playerId,
    defensivePosition: manualBattingPositions[index],
  })),
};

const leftLineup: GMBattingLineup = {
  opponentHand: "L",
  slots: rightLineup.slots.map(slot => ({
    ...slot,
    battingOrder: 10 - slot.battingOrder,
  })),
};

const battingUniverse = updateTeamBattingLineup(
  updateTeamBattingLineup(
    universe,
    battingTeamId,
    battingTeamId,
    rightLineup
  ),
  battingTeamId,
  battingTeamId,
  leftLineup
);

const battingSnapshot = structuredClone(battingUniverse);

const rightTeam = buildSimulationGameTeam(
  battingUniverse,
  battingGame,
  battingTeamId,
  profiles,
  "R"
);

const expectedRight = [...rightLineup.slots]
  .sort((a, b) => a.battingOrder - b.battingOrder)
  .map(slot => slot.playerId);

const expectedLeft = [...leftLineup.slots]
  .sort((a, b) => a.battingOrder - b.battingOrder)
  .map(slot => slot.playerId);

assert.deepEqual(
  rightTeam.lineup.map(player => player.playerId),
  expectedRight
);
pass("Manual right-handed batting order used by game builder");

const leftTeam = buildSimulationGameTeam(
  battingUniverse,
  battingGame,
  battingTeamId,
  profiles,
  "L"
);

assert.deepEqual(
  leftTeam.lineup.map(player => player.playerId),
  expectedLeft
);
pass("Manual left-handed batting order used by game builder");

assert.deepEqual(
  rightTeam.startingPitcher,
  baseline.startingPitcher
);

assert.deepEqual(
  rightTeam.bullpen,
  baseline.bullpen
);
pass("Manual batting does not alter pitching selection");

const leftOpponent = structuredClone(battingUniverse);

for (const player of leftOpponent.players) {
  if (player.organizationId === opposingTeamId) {
    player.throws = "L";
  }
}

const leftMatchup = buildSimulationGameMatchup(
  leftOpponent, battingGame, profiles
);

assert.deepEqual(
  leftMatchup.home.lineup.map(player => player.playerId),
  expectedLeft
);
pass("Actual opposing left-handed starter selects left lineup");

const rightOpponent = structuredClone(battingUniverse);

for (const player of rightOpponent.players) {
  if (player.organizationId === opposingTeamId) {
    player.throws = "R";
  }
}

const rightMatchup = buildSimulationGameMatchup(
  rightOpponent, battingGame, profiles
);

assert.deepEqual(
  rightMatchup.home.lineup.map(player => player.playerId),
  expectedRight
);
pass("Actual opposing right-handed starter selects right lineup");

assert.deepEqual(
  rightMatchup.away,
  buildSimulationGameTeam(
    rightOpponent,
    battingGame,
    opposingTeamId,
    profiles
  )
);
pass("Opponent automatic lineup remains unchanged");

const injured = structuredClone(battingUniverse);

const injuredId = expectedRight[0];

injured.players.find(
  player => player.id === injuredId
)!.rosterStatus = "injured";

const replacement = buildSimulationGameTeam(
  injured, battingGame, battingTeamId, profiles, "R"
);

assert.equal(replacement.lineup.length, 9);

assert.ok(!replacement.lineup.some(
  player => player.playerId === injuredId
));

assert.equal(
  new Set(replacement.lineup.map(
    player => player.playerId
  )).size,
  9
);
pass("Unavailable manual hitter automatically replaced");

const automatic = updateTeamManagementModes(
  battingUniverse,
  battingTeamId,
  battingTeamId,
  { lineupManagement: "automatic" }
);

assert.deepEqual(
  buildSimulationGameTeam(
    automatic, battingGame, battingTeamId, profiles, "R"
  ),
  baseline
);
pass("Automatic mode restores original batting selection");

assert.deepEqual(battingUniverse, battingSnapshot);
pass("Game preparation preserves saved batting preferences");

const simulationResult = runDailyGameSimulation(
  battingUniverse,
  "manual-batting-integration",
  profiles
);

assert.ok(simulationResult);
pass("Daily game simulation executes with manual batting");

assert.deepEqual(battingUniverse, battingSnapshot);
pass("Daily simulation preserves original universe");

console.log();

const springManual = structuredClone(battingUniverse);

const springGame: GMScheduledGame = {
  ...battingGame,
  gameType: "spring-training",
};

const secondBaseSlot = rightLineup.slots.find(
  slot => slot.defensivePosition === "2B"
)!;

springManual.players.find(
  player => player.id === secondBaseSlot.playerId
)!.position = "1B";

for (const player of springManual.players) {
  if (
    player.organizationId === battingTeamId &&
    player.position === "2B"
  ) {
    player.position = "1B";
  }
}

springManual.springTraining = {
  season: 2027,
  camps: springManual.teams.map(team => ({
    teamId: team.id,
    roster: springManual.players.filter(
      player => player.organizationId === team.id
    ).map(player => ({
      playerId: player.id,
      teamId: team.id,
      invitationType: "forty-man",
      status: "in-camp",
      invitationDate: "2027-02-15",
      decisionDate: null,
    })),
  })),
} as NonNullable<GMUniverse["springTraining"]>;

for (const player of springManual.players) {
  player.onActiveRoster = false;
  player.rosterStatus = "40-man";
}

const springSnapshot = structuredClone(springManual);

const springManualTeam = buildSimulationGameTeam(
  springManual,
  springGame,
  battingTeamId,
  profiles,
  "R"
);

assert.deepEqual(
  springManualTeam.lineup.map(player => player.playerId),
  expectedRight
);

pass("Spring training respects saved manual batting order");
pass("First baseman assigned to second base remains selected");

const springInjured = structuredClone(springManual);

springInjured.players.find(
  player => player.id === secondBaseSlot.playerId
)!.rosterStatus = "injured";

const springReplacement = buildSimulationGameTeam(
  springInjured,
  springGame,
  battingTeamId,
  profiles,
  "R"
);

assert.equal(springReplacement.lineup.length, 9);
assert.equal(new Set(
  springReplacement.lineup.map(player => player.playerId)
).size, 9);

assert.ok(!springReplacement.lineup.some(
  player => player.playerId === secondBaseSlot.playerId
));

pass("Injured manual spring training hitter replaced");

assert.deepEqual(springManual, springSnapshot);

pass("Spring training preserves saved lineup preferences");

console.log("MANUAL BATTING SIMULATION: PASS");
