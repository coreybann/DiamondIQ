import {
  recoverInjuredPlayer,
  evaluateInjuredListReinstatement,
  reinstateInjuredListPlayer,
} from "../../src/lib/play-gm/recoverInjuredPlayer";

import {
  recordPlayerInjury,
  isPlayerMedicallyAvailable,
} from "../../src/lib/play-gm/recordPlayerInjury";

import {
  placePlayerOnInjuredList,
} from "../../src/lib/play-gm/placePlayerOnInjuredList";

import {
  generatePlayerInjury,
} from "../../src/lib/play-gm/generatePlayerInjury";

import {
  createPlayerFatigue,
} from "../../src/lib/play-gm/initializePlayerHealth";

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

const hitter = players[0];
const pitcher = players[13];

function injure(
  current: GMUniverse,
  player: GMPlayer
): GMUniverse {
  const injury = generatePlayerInjury(
    player,
    createPlayerFatigue(player.id),
    {
      plateAppearances: 4,
      battersFaced: 22,
    },
    current.currentDate,
    () => 0
  );

  assert.ok(injury);

  return recordPlayerInjury(current, injury);
}

function onDate(
  current: GMUniverse,
  date: string
): GMUniverse {
  return { ...current, currentDate: date };
}

const injured = injure(universe, hitter);

assert.throws(() =>
  recoverInjuredPlayer(injured, hitter.id)
);

pass("Premature medical recovery rejected");

const recovered = recoverInjuredPlayer(
  onDate(injured, "2027-03-26"),
  hitter.id
);

assert.equal(
  recovered.playerHealth!.injuries[0].status,
  "recovered"
);

assert.equal(
  recovered.playerHealth!.injuries[0].actualRecoveryDate,
  "2027-03-26"
);

pass("Medical recovery recorded");

assert.equal(
  recovered.players[0].rosterStatus,
  "active"
);

assert.equal(
  isPlayerMedicallyAvailable(recovered, hitter.id),
  true
);

pass("Recovered non-IL player becomes available");

assert.throws(() =>
  recoverInjuredPlayer(recovered, hitter.id)
);

pass("Duplicate recovery rejected");

const tenDay = placePlayerOnInjuredList(
  injured, 1, hitter.id, "10-day"
);

assert.throws(() =>
  reinstateInjuredListPlayer(
    onDate(tenDay, "2027-04-04"),
    1, hitter.id
  )
);

pass("Unrecovered IL player cannot be reinstated");

const recoveredIL = recoverInjuredPlayer(
  onDate(tenDay, "2027-03-26"),
  hitter.id
);

assert.equal(
  recoveredIL.players[0].rosterStatus,
  "injured"
);

assert.equal(
  recoveredIL.players[0].onActiveRoster,
  false
);

pass("Medical recovery does not bypass injured list");

assert.throws(() =>
  reinstateInjuredListPlayer(
    recoveredIL, 1, hitter.id
  )
);

pass("Minimum IL duration enforced");

const ready = onDate(
  recoveredIL, "2027-04-04"
);

assert.equal(
  evaluateInjuredListReinstatement(
    ready, 1, hitter.id
  ).eligible,
  true
);

pass("Recovered player eligible on reinstatement date");

const reinstated = reinstateInjuredListPlayer(
  ready, 1, hitter.id
);

assert.equal(
  reinstated.players[0].onActiveRoster,
  true
);

assert.equal(
  reinstated.players[0].onFortyMan,
  true
);

assert.equal(
  reinstated.players[0].rosterStatus,
  "active"
);

assert.equal(
  reinstated.playerHealth!.injuredListRecords[0].status,
  "reinstated"
);

pass("Player successfully reinstated");

assert.equal(
  reinstated.playerHealth!.injuredListRecords[0]
    .reinstatementDate,
  "2027-04-04"
);

assert.equal(
  reinstated.transactions.length,
  ready.transactions.length + 1
);

pass("Reinstatement date and transaction recorded");

assert.throws(() =>
  reinstateInjuredListPlayer(
    reinstated, 1, hitter.id
  )
);

pass("Duplicate reinstatement rejected");

assert.throws(() =>
  reinstateInjuredListPlayer(
    ready, 2, hitter.id
  )
);

pass("Incorrect organization rejected");

function addPlayer(
  current: GMUniverse,
  id: number,
  position: string,
  active: boolean
) {
  current.players.push({
    ...hitter,
    id,
    name: "Replacement " + id,
    position,
    rosterStatus: active ? "active" : "40-man",
    onActiveRoster: active,
    onFortyMan: true,
  });

  current.teams[0].playerIds.push(id);
}

const fullActive = structuredClone(ready);

addPlayer(fullActive, 900001, "OF", true);

assert.throws(() =>
  reinstateInjuredListPlayer(
    fullActive, 1, hitter.id
  )
);

pass("Full active roster blocks reinstatement");

const pitcherIL = placePlayerOnInjuredList(
  injure(universe, pitcher),
  1, pitcher.id, "15-day"
);

const pitcherReady = recoverInjuredPlayer(
  onDate(pitcherIL, "2027-04-09"),
  pitcher.id
);

const pitcherLimit = structuredClone(pitcherReady);

pitcherLimit.players.find(
  row => row.id === hitter.id
)!.onActiveRoster = false;

addPlayer(pitcherLimit, 900002, "RP", true);

assert.throws(() =>
  reinstateInjuredListPlayer(
    pitcherLimit, 1, pitcher.id
  )
);

pass("Active pitcher limit enforced");

const fullForty = structuredClone(universe);

for (let i = 0; i < 14; i++) {
  addPlayer(
    fullForty, 910000 + i, "OF", false
  );
}

const sixtyDay = placePlayerOnInjuredList(
  injure(fullForty, hitter),
  1, hitter.id, "60-day"
);

const sixtyReady = recoverInjuredPlayer(
  onDate(sixtyDay, "2027-05-24"),
  hitter.id
);

const blockedForty = structuredClone(sixtyReady);

addPlayer(blockedForty, 920000, "OF", false);

assert.throws(() =>
  reinstateInjuredListPlayer(
    blockedForty, 1, hitter.id
  )
);

pass("60-day IL return requires 40-man space");

const sixtyReturned = reinstateInjuredListPlayer(
  sixtyReady, 1, hitter.id
);

assert.equal(
  sixtyReturned.players[0].onFortyMan,
  true
);

assert.equal(
  sixtyReturned.players[0].onActiveRoster,
  true
);

pass("60-day IL reinstatement restores both roster spots");

assert.deepEqual(
  reinstated.teams,
  universe.teams
);

assert.equal(
  reinstated.players[0].salaryMillions,
  hitter.salaryMillions
);

assert.deepEqual(universe, original);

pass("Ownership, payroll and original universe preserved");

console.log("ALL 17 INJURY RECOVERY CHECKS PASSED");
