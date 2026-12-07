import {
  integrateFranchiseDraft,
  isDraftBlockingCalendar,
} from "../../src/lib/play-gm/integrateFranchiseDraft";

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


const snapshot = structuredClone(universe);

const humanTeamId = universe.teams[0].id;

const offseason = integrateFranchiseDraft(
  {
    ...universe,
    currentDate: "2026-12-05",
  },
  humanTeamId,
  seed
);

assert.equal(
  offseason.universe.amateurDraft,
  undefined
);

pass("Draft preparation waits until scouting calendar opens");

const initialized = integrateFranchiseDraft(
  universe,
  humanTeamId,
  seed
);

const initializedDraft =
  initialized.universe.amateurDraft!;

assert.equal(initializedDraft.status, "scouting");
assert.equal(initializedDraft.prospects.length, 900);
assert.equal(initializedDraft.picks.length, 600);
assert.equal(initializedDraft.bonusPools.length, 30);

pass("Calendar automatically initializes draft preparation");

assert.equal(
  initializedDraft.draftOrderSource,
  "simulated"
);

assert.equal(
  initializedDraft.bonusPoolSource,
  "simulated"
);

pass("Provisional draft data explicitly identified as simulated");

const repeated = integrateFranchiseDraft(
  initialized.universe,
  humanTeamId,
  seed
);

assert.deepEqual(
  repeated.universe,
  initialized.universe
);

pass("Daily scouting does not regenerate draft class or order");

const draftDay = integrateFranchiseDraft(
  {
    ...initialized.universe,
    currentDate: calendar.draftStartDate,
  },
  humanTeamId,
  seed
);

assert.equal(
  draftDay.universe.amateurDraft!.status,
  "in-progress"
);

assert.equal(draftDay.awaitingHuman, true);

pass("Draft day automatically processes AI selections");

assert.equal(
  getCurrentDraftPick(
    draftDay.universe
  )?.selectingTeamId,
  humanTeamId
);

assert.equal(draftDay.calendarBlocked, true);

assert.equal(
  isDraftBlockingCalendar(draftDay.universe),
  true
);

pass("Calendar pauses for unresolved draft selections");

let current = draftDay.universe;

while (true) {
  const currentPick = getCurrentDraftPick(current);

  if (!currentPick) {
    break;
  }

  const available =
    current.amateurDraft!.prospects.find(
      item => item.status === "available"
    )!;

  current = executeDraftSelection(
    current,
    currentPick.selectingTeamId,
    currentPick.id,
    available.id
  ).universe;
}

assert.equal(
  isDraftBlockingCalendar(current),
  false
);

pass("Calendar unblocks after all draft selections resolve");

const signingDay = integrateFranchiseDraft(
  {
    ...current,
    currentDate: "2027-07-13",
  },
  humanTeamId,
  seed
);

assert.equal(
  signingDay.universe.amateurDraft!.status,
  "signing-period"
);

assert.ok(signingDay.aiSignings > 0);

pass("Signing period automatically processes AI signings");

assert.ok(
  signingDay.universe.amateurDraft!.signings
    .filter(item => item.teamId === humanTeamId)
    .every(item => item.status === "pending")
);

pass("Human signing decisions remain user-controlled");

const expired = integrateFranchiseDraft(
  {
    ...signingDay.universe,
    currentDate: "2027-08-02",
  },
  humanTeamId,
  seed
);

assert.equal(
  expired.universe.amateurDraft!.status,
  "completed"
);

assert.ok(expired.unsigned >= 20);

pass("Signing deadline automatically resolves unsigned prospects");

const finished = integrateFranchiseDraft(
  {
    ...expired.universe,
    currentDate: "2027-08-03",
  },
  humanTeamId,
  seed
);

assert.equal(finished.aiSelections, 0);
assert.equal(finished.aiSignings, 0);
assert.equal(finished.unsigned, 0);

assert.deepEqual(
  finished.universe.amateurDraft,
  expired.universe.amateurDraft
);

pass("Completed draft remains stable during calendar advancement");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(finished.universe)
  ).amateurDraft,
  finished.universe.amateurDraft
);

pass("Integrated draft state survives save serialization");

for (const team of universe.teams) {
  const updated = finished.universe.teams.find(
    item => item.id === team.id
  )!;

  assert.equal(
    updated.payrollMillions,
    team.payrollMillions
  );

  assert.equal(
    updated.payrollKnown,
    team.payrollKnown
  );
}

assert.deepEqual(universe, snapshot);

pass("Calendar integration preserves MLB payroll and original state");

console.log(
  "Automatic AI signings:",
  signingDay.aiSignings
);

console.log(
  "Expired unsigned prospects:",
  expired.unsigned
);

console.log("ALL 13 DRAFT CALENDAR INTEGRATION CHECKS PASSED");
