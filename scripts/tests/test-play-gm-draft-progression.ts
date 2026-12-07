import {
  advanceAmateurDraft,
  submitHumanDraftSelection,
} from "../../src/lib/play-gm/advanceAmateurDraft";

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

const humanTeamId =
  draft.picks[10].selectingTeamId;

const first = advanceAmateurDraft(
  active,
  humanTeamId,
  seed
);

assert.equal(first.status, "awaiting-human");
assert.equal(first.aiSelections, 10);
assert.equal(first.humanSelections, 0);

pass("AI automatically processes preceding draft selections");

assert.equal(
  first.nextPick?.selectingTeamId,
  humanTeamId
);

assert.equal(
  first.nextPick?.overallPick,
  11
);

pass("Draft pauses when human organization is on the clock");

assert.equal(
  first.universe.amateurDraft!.signings.filter(
    item => item.teamId === humanTeamId
  ).length,
  0
);

pass("AI never selects on behalf of human organization");

const repeated = advanceAmateurDraft(
  first.universe,
  humanTeamId,
  seed
);

assert.equal(repeated.status, "awaiting-human");
assert.equal(repeated.aiSelections, 0);
assert.equal(repeated.universe, first.universe);

pass("Repeated advancement preserves pending human selection");

const available =
  first.universe.amateurDraft!.prospects.find(
    item => item.status === "available"
  )!;

const submitted = submitHumanDraftSelection(
  first.universe,
  humanTeamId,
  available.id,
  seed
);

assert.equal(submitted.humanSelections, 1);

assert.equal(
  submitted.universe.amateurDraft!.prospects.find(
    item => item.id === available.id
  )?.draftedByTeamId,
  humanTeamId
);

pass("Human selection officially recorded");

assert.equal(
  submitted.completedPickIds[0],
  first.nextPick!.id
);

assert.equal(
  submitted.completedPickIds.length,
  submitted.aiSelections + 1
);

pass("Human and AI selections tracked together");

assert.equal(
  submitted.status,
  "awaiting-human"
);

assert.equal(
  submitted.nextPick?.selectingTeamId,
  humanTeamId
);

assert.equal(submitted.nextPick?.round, 2);

pass("AI resumes automatically until next human selection");

const limited = advanceAmateurDraft(
  active,
  humanTeamId,
  seed,
  3
);

assert.equal(limited.status, "selection-limit");
assert.equal(limited.aiSelections, 3);
assert.equal(limited.nextPick?.overallPick, 4);

pass("Draft progression supports bounded AI batches");

const resumed = advanceAmateurDraft(
  limited.universe,
  humanTeamId,
  seed
);

assert.deepEqual(
  resumed.universe,
  first.universe
);

pass("Resuming bounded batches produces identical draft results");

assert.throws(() =>
  submitHumanDraftSelection(
    active,
    humanTeamId,
    prospect.id,
    seed
  )
);

pass("Human cannot select outside organization's turn");

assert.throws(() =>
  submitHumanDraftSelection(
    first.universe,
    humanTeamId,
    first.universe.amateurDraft!.signings[0].prospectId,
    seed
  )
);

pass("Human cannot select previously drafted prospect");

assert.throws(() =>
  advanceAmateurDraft(active, -1, seed)
);

assert.throws(() =>
  advanceAmateurDraft(active, humanTeamId, "")
);

assert.throws(() =>
  advanceAmateurDraft(active, humanTeamId, seed, 0)
);

assert.throws(() =>
  advanceAmateurDraft(active, humanTeamId, seed, 601)
);

assert.throws(() =>
  advanceAmateurDraft(prepared, humanTeamId, seed)
);

pass("Invalid draft progression requests rejected");

let current = submitted.universe;
let progression = submitted;

let humanSelections = 1;

let aiSelections =
  first.aiSelections + submitted.aiSelections;

while (progression.status !== "selections-completed") {
  assert.equal(
    progression.status,
    "awaiting-human"
  );

  assert.equal(
    progression.nextPick?.selectingTeamId,
    humanTeamId
  );

  const candidate =
    current.amateurDraft!.prospects.find(
      item => item.status === "available"
    )!;

  progression = submitHumanDraftSelection(
    current,
    humanTeamId,
    candidate.id,
    seed
  );

  current = progression.universe;

  humanSelections += progression.humanSelections;
  aiSelections += progression.aiSelections;
}

assert.equal(humanSelections, 20);
assert.equal(aiSelections, 580);
assert.equal(progression.nextPick, null);

pass("Complete draft processes 20 human and 580 AI selections");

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

assert.equal(
  new Set(
    current.amateurDraft!.signings.map(
      item => item.prospectId
    )
  ).size,
  600
);

pass("Complete draft preserves unique selections and signing rights");

for (const team of universe.teams) {
  assert.equal(
    current.amateurDraft!.signings.filter(
      item => item.teamId === team.id
    ).length,
    20
  );
}

pass("All 30 organizations complete their draft selections");

const finished = advanceAmateurDraft(
  current,
  humanTeamId,
  seed
);

assert.equal(
  finished.status,
  "selections-completed"
);

assert.equal(finished.aiSelections, 0);
assert.equal(finished.universe, current);

pass("Completed draft cannot generate additional selections");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(current)
  ).amateurDraft,
  current.amateurDraft
);

pass("Complete draft progression survives save serialization");

assert.deepEqual(
  current.amateurDraft!.bonusPools,
  draft.bonusPools
);

assert.deepEqual(current.players, universe.players);
assert.deepEqual(current.teams, universe.teams);
assert.deepEqual(current.transactions, universe.transactions);

assert.deepEqual(active, snapshot);
assert.deepEqual(universe, original);

pass("Draft progression preserves professional ownership and finances");

console.log("Human selections:", humanSelections);
console.log("AI selections:", aiSelections);
console.log("Total selections:", humanSelections + aiSelections);

console.log("ALL 18 DRAFT PROGRESSION CHECKS PASSED");
