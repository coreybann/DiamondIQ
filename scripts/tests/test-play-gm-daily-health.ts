import {
  runDailyPlayerHealth,
} from "../../src/lib/play-gm/runDailyPlayerHealth";

import {
  initializePlayerHealth,
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

import {
  recordPlayerInjury,
} from "../../src/lib/play-gm/recordPlayerInjury";

import {
  generatePlayerInjury,
} from "../../src/lib/play-gm/generatePlayerInjury";

import {
  placePlayerOnInjuredList,
} from "../../src/lib/play-gm/placePlayerOnInjuredList";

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

const human = players.find(
  row =>
    row.organizationId === 1 &&
    row.onActiveRoster &&
    row.position === "C"
)!;

const ai = players.find(
  row =>
    row.organizationId === 2 &&
    row.onActiveRoster &&
    row.position === "C"
)!;

assert.ok(human);
assert.ok(ai);

function injure(
  current: GMUniverse,
  player: GMPlayer,
  recoveryDate: string
): GMUniverse {
  const injury = generatePlayerInjury(
    player,
    createPlayerFatigue(player.id),
    {
      plateAppearances: 4,
      battersFaced: 0,
    },
    current.currentDate,
    () => 0
  );

  assert.ok(injury);

  return recordPlayerInjury(
    current,
    {
      ...injury,
      injuryName: "Hamstring strain",
      severity: "moderate",
      estimatedRecoveryDate: recoveryDate,
    }
  );
}

const initialized = runDailyPlayerHealth(
  universe, 1
);

assert.equal(
  initialized.summary.fatigueRecordsProcessed,
  universe.players.length
);

pass("League-wide daily health initialized");

assert.equal(
  initialized.universe.playerHealth!.lastProcessedDate,
  universe.currentDate
);

pass("Daily health processing date recorded");

const repeated = runDailyPlayerHealth(
  initialized.universe, 1
);

assert.equal(
  repeated.universe,
  initialized.universe
);

assert.equal(
  repeated.summary.fatigueRecordsProcessed,
  0
);

pass("Duplicate daily health processing prevented");

const tired = initializePlayerHealth(
  structuredClone(universe)
);

const fatigue = tired.playerHealth!.fatigue.find(
  row => row.playerId === human.id
)!;

fatigue.fatigue = 80;
fatigue.lastGameDate = "2027-03-24";

const rested = runDailyPlayerHealth(
  tired, 1
);

assert.ok(
  rested.universe.playerHealth!.fatigue.find(
    row => row.playerId === human.id
  )!.fatigue < 80
);

pass("Daily fatigue recovery applied");

let injured = injure(
  universe,
  human,
  "2027-04-15"
);

injured = injure(
  injured,
  ai,
  "2027-04-15"
);

const managed = runDailyPlayerHealth(
  injured, 1
);

assert.equal(
  managed.summary.aiInjuredListPlacements,
  1
);

assert.ok(
  managed.universe.playerHealth!.injuredListRecords
    .some(row =>
      row.playerId === ai.id &&
      row.status === "active"
    )
);

pass("AI places injured player on appropriate IL");

assert.ok(
  !managed.universe.playerHealth!.injuredListRecords
    .some(row => row.playerId === human.id)
);

assert.equal(
  managed.universe.players.find(
    row => row.id === human.id
  )!.onActiveRoster,
  true
);

pass("Human injured list decisions remain user-controlled");

const shortTerm = injure(
  universe,
  ai,
  "2027-03-27"
);

const shortResult = runDailyPlayerHealth(
  shortTerm, 1
);

assert.equal(
  shortResult.summary.aiInjuredListPlacements,
  0
);

pass("Short-term AI injuries avoid unnecessary IL placement");

const shortRecovered = runDailyPlayerHealth(
  {
    ...shortResult.universe,
    currentDate: "2027-03-27",
  },
  1
);

assert.equal(
  shortRecovered.summary.medicalRecoveries,
  1
);

assert.equal(
  shortRecovered.universe.players.find(
    row => row.id === ai.id
  )!.rosterStatus,
  "active"
);

pass("Short-term injuries recover automatically");

const humanPlaced = placePlayerOnInjuredList(
  managed.universe,
  1,
  human.id,
  "10-day"
);

const ready = {
  ...humanPlaced,
  currentDate: "2027-04-15",
};

const recovered = runDailyPlayerHealth(
  ready, 1
);

assert.equal(
  recovered.summary.medicalRecoveries,
  2
);

pass("Human and AI medical recoveries processed");

assert.equal(
  recovered.summary.aiReinstatements,
  1
);

assert.equal(
  recovered.universe.players.find(
    row => row.id === ai.id
  )!.rosterStatus,
  "active"
);

pass("AI reinstates medically cleared eligible player");

assert.equal(
  recovered.universe.players.find(
    row => row.id === human.id
  )!.rosterStatus,
  "injured"
);

assert.ok(
  recovered.universe.playerHealth!.injuredListRecords
    .some(row =>
      row.playerId === human.id &&
      row.status === "active"
    )
);

pass("Human reinstatement remains user-controlled");

const blocked = structuredClone(ready);

const replacement: GMPlayer = {
  ...ai,
  id: 990001,
  name: "AI Replacement",
  rosterStatus: "active",
  onActiveRoster: true,
  onFortyMan: true,
};

blocked.players.push(replacement);

blocked.teams.find(
  row => row.id === 2
)!.playerIds.push(replacement.id);

const blockedResult = runDailyPlayerHealth(
  blocked, 1
);

assert.equal(
  blockedResult.summary.aiReinstatementsBlocked,
  1
);

assert.equal(
  blockedResult.summary.aiReinstatements,
  0
);

pass("Full AI roster blocks reinstatement");

assert.ok(
  blockedResult.universe.playerHealth!.fatigue
    .some(row => row.playerId === replacement.id)
);

pass("New players receive fatigue records");

assert.throws(() =>
  runDailyPlayerHealth(universe, 999999)
);

assert.throws(() =>
  runDailyPlayerHealth(universe, 1, 30)
);

pass("Invalid daily health inputs rejected");

assert.throws(() =>
  runDailyPlayerHealth(
    {
      ...recovered.universe,
      currentDate: "2027-04-14",
    },
    1
  )
);

pass("Out-of-order health processing rejected");

assert.deepEqual(
  recovered.universe.teams,
  universe.teams
);

assert.deepEqual(universe, original);

pass("Original universe and roster finances preserved");

console.log("ALL 16 DAILY HEALTH CHECKS PASSED");
