import {
  executeDraftSelection,
} from "../../src/lib/play-gm/executeDraftSelection";

import {
  getCurrentDraftPick,
  validateDraftSelection,
} from "../../src/lib/play-gm/validateDraftSelection";

import {
  initializeDraftOrder,
} from "../../src/lib/play-gm/initializeDraftOrder";

import {
  initializeDraftBonusPools,
} from "../../src/lib/play-gm/initializeDraftBonusPools";

import {
  generateAmateurDraftClass,
} from "../../src/lib/play-gm/generateAmateurDraftClass";

import {
  createSimulatedDraftCalendar,
  synchronizeAmateurDraftCalendar,
} from "../../src/lib/play-gm/amateurDraftCalendar";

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

const seed = "draft-selection-eligibility-test";

const calendar =
  createSimulatedDraftCalendar(universe.season);

const standings = universe.teams.map(
  (team, index) => ({
    teamId: team.id,
    wins: 50 + index * 2,
    losses: 112 - index * 2,
    madePostseason: index >= 18,
    lotteryRestricted: false,
  })
);

const prepared = initializeDraftBonusPools(
  initializeDraftOrder(
    generateAmateurDraftClass(
      synchronizeAmateurDraftCalendar(
        universe,
        calendar
      ),
      seed
    ),
    standings,
    seed
  )
);

const active = synchronizeAmateurDraftCalendar(
  {
    ...prepared,
    currentDate: calendar.draftStartDate,
  },
  calendar
);

const draft = active.amateurDraft!;
const pick = draft.picks[0];
const nextPick = draft.picks[1];
const prospect = draft.prospects[0];
const teamId = pick.selectingTeamId;


const snapshot = structuredClone(active);

const selected = executeDraftSelection(
  active,
  teamId,
  pick.id,
  prospect.id
);

assert.equal(selected.pick.status, "selected");
assert.equal(selected.pick.prospectId, prospect.id);
assert.equal(
  selected.pick.selectionDate,
  active.currentDate
);

pass("Draft selection officially recorded");

assert.equal(
  selected.prospect.status,
  "drafted"
);

assert.equal(
  selected.prospect.draftedByTeamId,
  teamId
);

assert.equal(
  selected.prospect.signedPlayerId,
  null
);

pass("Exclusive amateur signing rights established");

assert.equal(selected.signing.teamId, teamId);
assert.equal(selected.signing.pickId, pick.id);
assert.equal(
  selected.signing.prospectId,
  prospect.id
);

assert.equal(selected.signing.status, "pending");

pass("Pending draft signing record created");

assert.equal(
  selected.signing.signingBonusMillions,
  null
);

assert.equal(selected.signing.signedDate, null);
assert.equal(selected.signing.playerId, null);

pass("Draft selection does not prematurely sign prospect");

assert.equal(
  selected.universe.amateurDraft!.signings.length,
  1
);

assert.deepEqual(
  selected.universe.amateurDraft!.signings[0],
  selected.signing
);

pass("Signing rights persisted in draft state");

assert.equal(
  selected.nextPick?.id,
  nextPick.id
);

assert.equal(
  selected.draftSelectionsCompleted,
  false
);

pass("Draft clock advances to next organization");

assert.throws(() =>
  executeDraftSelection(
    selected.universe,
    teamId,
    pick.id,
    draft.prospects[1].id
  )
);

pass("Previously used draft pick cannot be reused");

assert.throws(() =>
  executeDraftSelection(
    selected.universe,
    nextPick.selectingTeamId,
    nextPick.id,
    prospect.id
  )
);

pass("Previously drafted prospect cannot be selected again");

assert.throws(() =>
  executeDraftSelection(
    active,
    nextPick.selectingTeamId,
    pick.id,
    prospect.id
  )
);

pass("Unauthorized organization selections rejected");

assert.throws(() =>
  executeDraftSelection(
    active,
    nextPick.selectingTeamId,
    nextPick.id,
    prospect.id
  )
);

pass("Out-of-order draft selections rejected");

assert.throws(() =>
  executeDraftSelection(
    prepared,
    teamId,
    pick.id,
    prospect.id
  )
);

pass("Draft execution blocked outside active selection phase");

assert.deepEqual(
  selected.universe.amateurDraft!.bonusPools,
  draft.bonusPools
);

pass("Drafting prospects does not spend bonus pool money");

assert.deepEqual(
  selected.universe.players,
  universe.players
);

assert.deepEqual(
  selected.universe.teams,
  universe.teams
);

assert.deepEqual(
  selected.universe.transactions,
  universe.transactions
);

pass("Professional rosters, payroll and transactions unchanged");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(selected.universe)
  ).amateurDraft,
  selected.universe.amateurDraft
);

pass("Draft selections survive save serialization");

let current = selected.universe;
let selections = 1;

while (true) {
  const currentPick = getCurrentDraftPick(current);

  if (!currentPick) {
    break;
  }

  const available = current.amateurDraft!.prospects.find(
    item => item.status === "available"
  )!;

  const result = executeDraftSelection(
    current,
    currentPick.selectingTeamId,
    currentPick.id,
    available.id
  );

  current = result.universe;
  selections++;

  if (selections === 600) {
    assert.equal(
      result.draftSelectionsCompleted,
      true
    );

    assert.equal(result.nextPick, null);
  }
}

assert.equal(selections, 600);

assert.equal(
  current.amateurDraft!.picks.filter(
    item => item.status === "selected"
  ).length,
  600
);

assert.equal(
  current.amateurDraft!.signings.length,
  600
);

pass("Complete 600-selection draft successfully executed");

assert.equal(
  new Set(
    current.amateurDraft!.signings.map(
      item => item.prospectId
    )
  ).size,
  600
);

assert.equal(
  current.amateurDraft!.prospects.filter(
    item => item.status === "available"
  ).length,
  300
);

pass("Full draft preserves unique selections and undrafted prospects");

for (const team of universe.teams) {
  assert.equal(
    current.amateurDraft!.signings.filter(
      item => item.teamId === team.id
    ).length,
    20
  );
}

pass("All organizations receive their 20 drafted prospects");

assert.deepEqual(
  current.amateurDraft!.bonusPools,
  draft.bonusPools
);

assert.deepEqual(current.players, universe.players);
assert.deepEqual(current.teams, universe.teams);
assert.deepEqual(current.transactions, universe.transactions);

assert.deepEqual(active, snapshot);
assert.deepEqual(universe, original);

pass("Full draft preserves original universe, payroll and ownership");

console.log("Completed selections:", selections);

console.log(
  "Pending signing records:",
  current.amateurDraft!.signings.length
);

console.log(
  "Undrafted prospects:",
  current.amateurDraft!.prospects.filter(
    item => item.status === "available"
  ).length
);

console.log("ALL 18 DRAFT EXECUTION CHECKS PASSED");
