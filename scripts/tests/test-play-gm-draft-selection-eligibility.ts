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

function validate(
  state: GMUniverse = active,
  selectingTeamId = teamId,
  selectedPickId = pick.id,
  selectedProspectId = prospect.id
) {
  return validateDraftSelection(
    state,
    selectingTeamId,
    selectedPickId,
    selectedProspectId
  );
}

assert.equal(getCurrentDraftPick(active)?.id, pick.id);

pass("First pending draft selection identified");

assert.deepEqual(
  validate(),
  {
    eligible: true,
    reason: null,
  }
);

pass("Valid on-the-clock selection approved");

assert.equal(
  validate(prepared).eligible,
  false
);

assert.equal(getCurrentDraftPick(prepared), null);

pass("Selections blocked before draft begins");

assert.equal(
  validate({
    ...active,
    currentDate: "2027-07-10",
  }).eligible,
  false
);

assert.equal(
  validate({
    ...active,
    currentDate: "2027-08-02",
  }).eligible,
  false
);

pass("Selections restricted to permitted calendar period");

assert.equal(
  validate(active, nextPick.selectingTeamId).eligible,
  false
);

pass("Another organization cannot use current draft pick");

assert.equal(
  validate(
    active,
    nextPick.selectingTeamId,
    nextPick.id
  ).eligible,
  false
);

pass("Out-of-order selections rejected");

assert.equal(
  validate(active, -1).eligible,
  false
);

assert.equal(
  validate(active, teamId, "missing-pick").eligible,
  false
);

assert.equal(
  validate(
    active,
    teamId,
    pick.id,
    "missing-prospect"
  ).eligible,
  false
);

pass("Unknown organization, pick and prospect rejected");

const resolved: GMUniverse = {
  ...active,
  amateurDraft: {
    ...draft,
    picks: draft.picks.map(item =>
      item.id === pick.id
        ? {
            ...item,
            status: "selected",
            prospectId: prospect.id,
            selectionDate: active.currentDate,
          }
        : item
    ),
    prospects: draft.prospects.map(item =>
      item.id === prospect.id
        ? {
            ...item,
            status: "drafted",
            draftedByTeamId: teamId,
          }
        : item
    ),
  },
};

assert.equal(
  getCurrentDraftPick(resolved)?.id,
  nextPick.id
);

pass("Draft clock advances past resolved selections");

assert.equal(
  validate(resolved).eligible,
  false
);

pass("Previously used draft picks cannot be reused");

assert.equal(
  validate(
    resolved,
    nextPick.selectingTeamId,
    nextPick.id
  ).eligible,
  false
);

pass("Previously drafted prospects cannot be selected again");

assert.equal(
  validate(
    resolved,
    nextPick.selectingTeamId,
    nextPick.id,
    draft.prospects[1].id
  ).eligible,
  true
);

pass("Next organization can select an available prospect");

for (const status of [
  "signed",
  "unsigned",
  "withdrawn",
] as const) {
  const unavailable: GMUniverse = {
    ...active,
    amateurDraft: {
      ...draft,
      prospects: draft.prospects.map(item =>
        item.id === prospect.id
          ? { ...item, status }
          : item
      ),
    },
  };

  assert.equal(
    validate(unavailable).eligible,
    false
  );
}

pass("Unavailable amateur prospect statuses rejected");

assert.equal(
  validate({
    ...active,
    amateurDraft: {
      ...draft,
      bonusPoolSource: undefined,
    },
  }).eligible,
  false
);

assert.equal(
  validate({
    ...active,
    amateurDraft: {
      ...draft,
      bonusPools: draft.bonusPools.map(pool =>
        pool.teamId === teamId
          ? {
              ...pool,
              allocatedMillions: null,
            }
          : pool
      ),
    },
  }).eligible,
  false
);

pass("Missing financial allocations prevent selections");

assert.throws(() =>
  getCurrentDraftPick({
    ...active,
    amateurDraft: {
      ...draft,
      picks: [...draft.picks, pick],
    },
  })
);

pass("Duplicate draft inventory detected");

assert.equal(
  getCurrentDraftPick({
    ...active,
    amateurDraft: {
      ...draft,
      picks: draft.picks.map(item => ({
        ...item,
        status: "forfeited",
      })),
    },
  }),
  null
);

pass("No current pick remains after all selections resolve");

assert.deepEqual(active, snapshot);
assert.deepEqual(universe, original);

pass("Selection validation preserves original universe and finances");

console.log(
  "Current overall pick:",
  pick.overallPick
);

console.log(
  "Next overall pick:",
  nextPick.overallPick
);

console.log("ALL 16 DRAFT SELECTION ELIGIBILITY CHECKS PASSED");
