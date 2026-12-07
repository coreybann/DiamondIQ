import {
  initializeDraftBonusPools,
  calculateSimulatedDraftSlotValue,
  calculateDraftBonusPoolCharge,
  BONUS_POOL_ROUNDS,
  LATE_ROUND_BONUS_THRESHOLD_MILLIONS,
} from "../../src/lib/play-gm/initializeDraftBonusPools";

import {
  initializeDraftOrder,
} from "../../src/lib/play-gm/initializeDraftOrder";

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

const standings = universe.teams.map(
  (team, index) => ({
    teamId: team.id,
    wins: 50 + index * 2,
    losses: 112 - index * 2,
    madePostseason: index >= 18,
    lotteryRestricted: false,
  })
);

const ordered = initializeDraftOrder(
  universe,
  standings,
  "draft-bonus-pool-test"
);

const snapshot = structuredClone(ordered);

const initialized =
  initializeDraftBonusPools(ordered);

const draft = initialized.amateurDraft!;

assert.equal(BONUS_POOL_ROUNDS, 10);

assert.equal(
  draft.picks.filter(
    pick => pick.slotValueMillions !== null
  ).length,
  300
);

pass("First ten rounds receive signing bonus slot values");

assert.ok(
  draft.picks
    .filter(pick => pick.round > 10)
    .every(pick => pick.slotValueMillions === null)
);

pass("Later-round picks remain without assigned slot values");

assert.equal(
  calculateSimulatedDraftSlotValue(1, 1),
  11
);

assert.equal(
  calculateSimulatedDraftSlotValue(300, 10),
  0.17
);

pass("Draft slot value endpoints validated");

for (let index = 1; index < 300; index++) {
  assert.ok(
    draft.picks[index].slotValueMillions! <=
    draft.picks[index - 1].slotValueMillions!
  );
}

pass("Slot values decrease with draft position");

assert.equal(draft.bonusPools.length, 30);

assert.ok(
  draft.bonusPools.every(
    pool =>
      pool.allocatedMillions! > 0 &&
      pool.committedMillions === 0 &&
      pool.spentMillions === 0
  )
);

pass("All organizations receive independent bonus pools");

for (const pool of draft.bonusPools) {
  const expected = draft.picks
    .filter(
      pick => pick.selectingTeamId === pool.teamId
    )
    .reduce(
      (total, pick) =>
        total + (pick.slotValueMillions ?? 0),
      0
    );

  assert.ok(
    Math.abs(
      pool.allocatedMillions! - expected
    ) < 0.000001
  );
}

pass("Organization bonus pools equal assigned slot totals");

const totalSlots = draft.picks.reduce(
  (total, pick) =>
    total + (pick.slotValueMillions ?? 0),
  0
);

const totalPools = draft.bonusPools.reduce(
  (total, pool) =>
    total + pool.allocatedMillions!,
  0
);

assert.ok(
  Math.abs(totalSlots - totalPools) < 0.000001
);

pass("League bonus pool accounting balances");

assert.equal(
  calculateDraftBonusPoolCharge(1, 5),
  5
);

assert.equal(
  calculateDraftBonusPoolCharge(10, 0.1),
  0.1
);

pass("First ten rounds charge full signing bonus");

assert.equal(
  LATE_ROUND_BONUS_THRESHOLD_MILLIONS,
  0.15
);

assert.equal(
  calculateDraftBonusPoolCharge(11, 0.1),
  0
);

assert.equal(
  calculateDraftBonusPoolCharge(20, 0.15),
  0
);

pass("Later-round bonuses within threshold exempt from pool");

assert.equal(
  calculateDraftBonusPoolCharge(11, 0.25),
  0.1
);

assert.equal(
  calculateDraftBonusPoolCharge(20, 1),
  0.85
);

pass("Later-round excess bonuses count toward pool");

assert.equal(
  calculateDraftBonusPoolCharge(1, 0),
  0
);

pass("Zero signing bonuses supported");

assert.equal(
  initializeDraftBonusPools(initialized),
  initialized
);

pass("Existing bonus allocations cannot be regenerated");

assert.equal(
  draft.bonusPoolSource,
  "simulated"
);

pass("Simulated financial source explicitly recorded");

assert.throws(() =>
  initializeDraftBonusPools(universe)
);

assert.throws(() =>
  initializeDraftBonusPools({
    ...ordered,
    amateurDraft: {
      ...ordered.amateurDraft!,
      picks: ordered.amateurDraft!.picks.slice(0, 599),
    },
  })
);

assert.throws(() =>
  initializeDraftBonusPools({
    ...ordered,
    amateurDraft: {
      ...ordered.amateurDraft!,
      status: "in-progress",
    },
  })
);

assert.throws(() =>
  calculateDraftBonusPoolCharge(21, 1)
);

assert.throws(() =>
  calculateDraftBonusPoolCharge(1, -1)
);

assert.throws(() =>
  calculateDraftBonusPoolCharge(1, Infinity)
);

assert.throws(() =>
  calculateSimulatedDraftSlotValue(31, 1)
);

pass("Invalid bonus pool and slot requests rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(initialized)
  ).amateurDraft,
  draft
);

pass("Bonus pool allocations survive save serialization");

assert.deepEqual(initialized.players, universe.players);
assert.deepEqual(initialized.teams, universe.teams);
assert.deepEqual(
  initialized.transactions,
  universe.transactions
);

assert.deepEqual(ordered, snapshot);
assert.deepEqual(universe, original);

pass("MLB payroll, ownership and original universe preserved");

const pools = draft.bonusPools.map(
  pool => pool.allocatedMillions!
);

console.log(
  "League bonus pools: $" +
  totalPools.toFixed(2) + "M"
);

console.log(
  "Largest organization pool: $" +
  Math.max(...pools).toFixed(2) + "M"
);

console.log(
  "Smallest organization pool: $" +
  Math.min(...pools).toFixed(2) + "M"
);

console.log("ALL 16 DRAFT BONUS POOL CHECKS PASSED");
