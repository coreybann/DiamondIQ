import {
  initializeDraftOrder,
} from "../../src/lib/play-gm/initializeDraftOrder";

import type {
  GMDraftOrderTeam,
} from "../../src/lib/play-gm/initializeDraftOrder";

import {
  simulateDraftLottery,
} from "../../src/lib/play-gm/evaluateDraftLottery";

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

const seed = "draft-order-test";

const standings: GMDraftOrderTeam[] =
  universe.teams.map((team, index) => ({
    teamId: team.id,
    wins: 50 + index * 2,
    losses: 112 - index * 2,
    madePostseason: index >= 18,
    lotteryRestricted: false,
    postseasonFinish:
      index >= 18
        ? 30 - index
        : undefined,
  }));

const standingsSnapshot =
  structuredClone(standings);

const initialized = initializeDraftOrder(
  universe,
  standings,
  seed
);

const draft = initialized.amateurDraft!;
const picks = draft.picks;

assert.equal(picks.length, 600);

pass("Complete 600-pick draft inventory generated");

assert.equal(
  new Set(picks.map(pick => pick.id)).size,
  600
);

assert.ok(
  picks.every(
    (pick, index) =>
      pick.overallPick === index + 1
  )
);

pass("Unique and sequential draft pick identifiers");

for (let round = 1; round <= 20; round++) {
  const roundPicks = picks.filter(
    pick => pick.round === round
  );

  assert.equal(roundPicks.length, 30);

  assert.equal(
    new Set(
      roundPicks.map(
        pick => pick.selectingTeamId
      )
    ).size,
    30
  );
}

pass("All 30 organizations receive one pick per round");

for (const team of universe.teams) {
  assert.equal(
    picks.filter(
      pick => pick.originalTeamId === team.id
    ).length,
    20
  );
}

pass("Each organization receives 20 standard selections");

const lottery = simulateDraftLottery(
  universe.season,
  standings,
  seed
);

assert.deepEqual(
  picks.slice(0, 6).map(
    pick => pick.selectingTeamId
  ),
  lottery.winningTeamIds
);

assert.deepEqual(
  draft.lotteryWinningTeamIds,
  lottery.winningTeamIds
);

pass("First six selections match lottery results");

const remainingNonPostseason = standings
  .filter(
    team =>
      !team.madePostseason &&
      !lottery.winningTeamIds.includes(team.teamId)
  )
  .map(team => team.teamId);

assert.deepEqual(
  picks.slice(6, 18).map(
    pick => pick.selectingTeamId
  ),
  remainingNonPostseason
);

pass("Remaining non-postseason selections ordered by record");

assert.deepEqual(
  picks.slice(18, 30).map(
    pick => pick.selectingTeamId
  ),
  standings.slice(18).map(
    team => team.teamId
  )
);

pass("Postseason organizations ordered by supplied finishes");

assert.deepEqual(
  picks.slice(30, 48).map(
    pick => pick.selectingTeamId
  ),
  standings.slice(0, 18).map(
    team => team.teamId
  )
);

pass("Later rounds use standings rather than lottery order");

for (let round = 3; round <= 20; round++) {
  assert.deepEqual(
    picks
      .filter(pick => pick.round === round)
      .map(pick => pick.selectingTeamId),
    picks
      .filter(pick => pick.round === 2)
      .map(pick => pick.selectingTeamId)
  );
}

pass("Subsequent draft rounds retain consistent ordering");

assert.ok(
  picks.every(pick =>
    pick.season === universe.season &&
    pick.status === "pending" &&
    pick.prospectId === null &&
    pick.selectionDate === null &&
    pick.slotValueMillions === null &&
    pick.originalTeamId === pick.selectingTeamId
  )
);

pass("Draft picks remain unused and financially unallocated");

assert.equal(
  draft.draftOrderSource,
  "simulated"
);

pass("Simulated draft order source recorded");

assert.deepEqual(
  initializeDraftOrder(
    universe,
    [...standings].reverse(),
    seed
  ),
  initialized
);

pass("Draft order reproducible regardless of input ordering");

assert.equal(
  initializeDraftOrder(
    initialized,
    standings,
    "different-seed"
  ),
  initialized
);

pass("Existing draft order cannot be regenerated");

assert.throws(() =>
  initializeDraftOrder(
    universe,
    standings.slice(0, 29),
    seed
  )
);

assert.throws(() =>
  initializeDraftOrder(
    universe,
    standings.map((team, index) =>
      index === 0
        ? { ...team, teamId: -1 }
        : team
    ),
    seed
  )
);

assert.throws(() =>
  initializeDraftOrder(
    universe,
    standings.map(team =>
      team.madePostseason
        ? { ...team, postseasonFinish: 1 }
        : team
    ),
    seed
  )
);

assert.throws(() =>
  initializeDraftOrder(
    {
      ...initialized,
      amateurDraft: {
        ...draft,
        picks: [],
        status: "in-progress",
      },
    },
    standings,
    seed
  )
);

pass("Invalid draft order requests rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(initialized)
  ).amateurDraft,
  draft
);

pass("Draft order survives save serialization");

assert.deepEqual(initialized.players, universe.players);
assert.deepEqual(initialized.teams, universe.teams);
assert.deepEqual(
  initialized.transactions,
  universe.transactions
);

assert.deepEqual(standings, standingsSnapshot);
assert.deepEqual(universe, original);

pass("Original standings, ownership and finances preserved");

console.log("Draft rounds:", 20);
console.log("Total selections:", picks.length);
console.log("Selections per organization:", 20);

console.log(
  "First six selections:",
  draft.lotteryWinningTeamIds!.join(", ")
);

console.log("ALL 16 DRAFT ORDER CHECKS PASSED");
