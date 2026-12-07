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
  getGMNotifications,
} from "../../src/lib/play-gm/getGMNotifications";

import {
  updateTeamManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

const notificationTeamId = universe.teams[0].id;

const notificationSnapshot = structuredClone(universe);

const healthyNotifications = getGMNotifications(
  universe,
  notificationTeamId,
  "regular-season"
);

assert.ok(
  !healthyNotifications.some(
    entry => entry.severity === "critical"
  )
);
pass("Healthy roster has no critical alerts");

const depletedNotificationUniverse =
  structuredClone(universe);

for (const player of depletedNotificationUniverse.players) {
  if (player.organizationId === notificationTeamId) {
    player.onActiveRoster = false;
  }
}

const depletedNotifications = getGMNotifications(
  depletedNotificationUniverse,
  notificationTeamId,
  "regular-season"
);

assert.ok(depletedNotifications.some(
  entry => entry.id === "insufficient-hitters"
));
pass("Insufficient hitter alert");

assert.ok(depletedNotifications.some(
  entry => entry.id === "insufficient-pitchers"
));
pass("Insufficient pitcher alert");

const offseasonNotifications = getGMNotifications(
  depletedNotificationUniverse,
  notificationTeamId,
  "offseason"
);

assert.ok(!offseasonNotifications.some(
  entry => entry.id.startsWith("insufficient-")
));
pass("Offseason roster shortage alerts suppressed");

const manualNotificationUniverse =
  updateTeamManagementModes(
    universe,
    notificationTeamId,
    notificationTeamId,
    {
      lineupManagement: "manual",
      pitchingManagement: "manual",
    }
  );

const manualNotifications = getGMNotifications(
  manualNotificationUniverse,
  notificationTeamId,
  "regular-season"
);

assert.ok(manualNotifications.some(
  entry => entry.id === "incomplete-lineup-L"
));
pass("Incomplete left-handed lineup alert");

assert.ok(manualNotifications.some(
  entry => entry.id === "incomplete-lineup-R"
));
pass("Incomplete right-handed lineup alert");

assert.ok(manualNotifications.some(
  entry => entry.id === "incomplete-rotation"
));
pass("Incomplete starting rotation alert");

const combinedNotifications = getGMNotifications(
  updateTeamManagementModes(
    depletedNotificationUniverse,
    notificationTeamId,
    notificationTeamId,
    { lineupManagement: "manual" }
  ),
  notificationTeamId,
  "regular-season"
);

assert.equal(
  combinedNotifications[0].severity,
  "critical"
);
pass("Critical notifications receive highest priority");

assert.equal(
  new Set(
    combinedNotifications.map(entry => entry.id)
  ).size,
  combinedNotifications.length
);
pass("Notification identifiers are unique");

assert.ok(combinedNotifications.every(
  entry => entry.title && entry.description && entry.route
));
pass("Notifications contain actionable navigation");

const opponentNotifications = getGMNotifications(
  depletedNotificationUniverse,
  universe.teams[1].id,
  "regular-season"
);

assert.ok(!opponentNotifications.some(
  entry => entry.id.startsWith("insufficient-")
));
pass("Notifications isolated to selected organization");

assert.throws(() =>
  getGMNotifications(universe, -1, "regular-season")
);
pass("Unknown organization rejected");

assert.deepEqual(universe, notificationSnapshot);
pass("Notification engine does not mutate franchise");

console.log();
console.log("GM NOTIFICATIONS: PASS");
