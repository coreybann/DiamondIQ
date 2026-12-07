import {
  placePlayerOnInjuredList,
  evaluateInjuredListEligibility,
} from "../../src/lib/play-gm/placePlayerOnInjuredList";

import {
  recordPlayerInjury,
} from "../../src/lib/play-gm/recordPlayerInjury";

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
  player: GMPlayer,
  concussion = false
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

  return recordPlayerInjury(
    current,
    concussion
      ? {
          ...injury,
          category: "concussion",
          injuryName: "Concussion",
        }
      : injury
  );
}

const injured = injure(universe, hitter);

assert.equal(
  evaluateInjuredListEligibility(
    injured, 1, hitter.id, "10-day"
  ).eligible,
  true
);

pass("Position player eligible for 10-day IL");

const tenDay = placePlayerOnInjuredList(
  injured, 1, hitter.id, "10-day"
);

const placed = tenDay.players.find(
  row => row.id === hitter.id
)!;

assert.equal(placed.onActiveRoster, false);
assert.equal(placed.onFortyMan, true);
assert.equal(placed.rosterStatus, "injured");

pass("10-day IL frees active roster spot only");

const record =
  tenDay.playerHealth!.injuredListRecords[0];

assert.equal(record.placementDate, "2027-03-25");
assert.equal(
  record.earliestReinstatementDate,
  "2027-04-04"
);

pass("Ten-day minimum reinstatement date calculated");

const injuredPitcher = injure(universe, pitcher);

assert.throws(() =>
  placePlayerOnInjuredList(
    injuredPitcher, 1, pitcher.id, "10-day"
  )
);

pass("Pitcher cannot use 10-day IL");

const fifteenDay = placePlayerOnInjuredList(
  injuredPitcher, 1, pitcher.id, "15-day"
);

assert.equal(
  fifteenDay.playerHealth!.injuredListRecords[0]
    .earliestReinstatementDate,
  "2027-04-09"
);

pass("Pitcher 15-day IL supported");

assert.throws(() =>
  placePlayerOnInjuredList(
    injured, 1, hitter.id, "15-day"
  )
);

pass("Position player cannot use 15-day IL");

assert.throws(() =>
  placePlayerOnInjuredList(
    injured, 1, hitter.id, "7-day"
  )
);

pass("Seven-day IL restricted to concussion injuries");

const concussion = injure(
  universe, hitter, true
);

const sevenDay = placePlayerOnInjuredList(
  concussion, 1, hitter.id, "7-day"
);

assert.equal(
  sevenDay.playerHealth!.injuredListRecords[0]
    .earliestReinstatementDate,
  "2027-04-01"
);

pass("Concussion IL supported");

assert.throws(() =>
  placePlayerOnInjuredList(
    injured, 1, hitter.id, "60-day"
  )
);

pass("60-day IL requires full 40-man roster");

const fullRoster = structuredClone(universe);

for (let i = 0; i < 14; i++) {
  const extra: GMPlayer = {
    ...hitter,
    id: 900000 + i,
    name: "Extra player " + i,
    rosterStatus: "40-man",
    onActiveRoster: false,
    onFortyMan: true,
  };

  fullRoster.players.push(extra);
  fullRoster.teams[0].playerIds.push(extra.id);
}

const longTerm = injure(fullRoster, hitter);

const sixtyDay = placePlayerOnInjuredList(
  longTerm, 1, hitter.id, "60-day"
);

const sixtyPlayer = sixtyDay.players.find(
  row => row.id === hitter.id
)!;

assert.equal(sixtyPlayer.onFortyMan, false);
assert.equal(sixtyPlayer.onActiveRoster, false);

assert.equal(
  sixtyDay.playerHealth!.injuredListRecords[0]
    .earliestReinstatementDate,
  "2027-05-24"
);

pass("60-day IL frees active and 40-man roster spots");

assert.equal(
  sixtyPlayer.organizationId,
  hitter.organizationId
);

assert.deepEqual(sixtyDay.teams, fullRoster.teams);

assert.equal(
  sixtyPlayer.salaryMillions,
  hitter.salaryMillions
);

pass("Ownership and payroll obligations preserved");

assert.throws(() =>
  placePlayerOnInjuredList(
    tenDay, 1, hitter.id, "10-day"
  )
);

pass("Duplicate injured list placement rejected");

assert.throws(() =>
  placePlayerOnInjuredList(
    injured, 2, hitter.id, "10-day"
  )
);

pass("Incorrect organization rejected");

assert.throws(() =>
  placePlayerOnInjuredList(
    universe, 1, hitter.id, "10-day"
  )
);

pass("Healthy player placement rejected");

assert.equal(
  tenDay.transactions.length,
  universe.transactions.length + 1
);

assert.equal(
  tenDay.transactions.at(-1)?.type,
  "roster-move"
);

pass("Injured list transaction recorded");

assert.deepEqual(universe, original);

assert.deepEqual(
  JSON.parse(JSON.stringify(sixtyDay)),
  sixtyDay
);

pass("Original universe preserved and IL state serializable");

console.log("ALL 16 INJURED LIST CHECKS PASSED");
