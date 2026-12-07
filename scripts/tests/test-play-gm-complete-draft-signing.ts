import {
  completeDraftSigning,
  allocateDraftPlayerId,
} from "../../src/lib/play-gm/completeDraftSigning";

import {
  calculateDraftSigningDemand,
  negotiateDraftSigning,
} from "../../src/lib/play-gm/negotiateDraftSigning";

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

const signingState: GMUniverse = {
  ...selected.universe,
  currentDate: "2027-07-13",
  amateurDraft: {
    ...selected.universe.amateurDraft!,
    status: "signing-period",
  },
};


const demand = calculateDraftSigningDemand(
  signingState,
  teamId,
  prospect.id,
  seed
);

const accepted = negotiateDraftSigning(
  signingState,
  teamId,
  prospect.id,
  demand,
  seed
);

const acceptedSnapshot =
  structuredClone(accepted.universe);

const result = completeDraftSigning(
  accepted.universe,
  teamId,
  prospect.id
);

const updated = result.universe;

assert.equal(result.signing.status, "signed");
assert.equal(
  result.signing.signedDate,
  signingState.currentDate
);

pass("Accepted amateur signing successfully completed");

assert.equal(
  result.prospect.status,
  "signed"
);

assert.equal(
  result.prospect.signedPlayerId,
  result.player.id
);

assert.equal(
  result.signing.playerId,
  result.player.id
);

pass("Amateur and professional player records linked");

assert.ok(
  !universe.players.some(
    player => player.id === result.player.id
  )
);

assert.ok(
  result.player.id >= 1000000000
);

pass("Unique synthetic professional player ID allocated");

assert.equal(
  updated.players.length,
  universe.players.length + 1
);

assert.deepEqual(
  updated.players.find(
    player => player.id === result.player.id
  ),
  result.player
);

pass("Drafted prospect added to professional player universe");

assert.equal(
  result.player.organizationId,
  teamId
);

assert.ok(
  updated.teams.find(
    team => team.id === teamId
  )!.playerIds.includes(result.player.id)
);

assert.equal(
  updated.teams.filter(
    team => team.playerIds.includes(result.player.id)
  ).length,
  1
);

pass("Signed prospect assigned exclusively to drafting organization");

assert.equal(
  result.player.rosterStatus,
  "minor-league"
);

assert.equal(result.player.onFortyMan, false);
assert.equal(result.player.onActiveRoster, false);

pass("Amateur signing does not occupy MLB roster space");

assert.equal(
  result.player.name,
  prospect.name
);

assert.equal(result.player.age, prospect.age);
assert.equal(result.player.position, prospect.position);
assert.equal(result.player.bats, prospect.bats);
assert.equal(result.player.throws, prospect.throws);

pass("Amateur player identity and attributes preserved");

const development =
  updated.playerDevelopment!.records.find(
    record => record.playerId === result.player.id
  )!;

assert.equal(
  development.currentTalent,
  prospect.currentTalent
);

assert.equal(
  development.potentialTalent,
  prospect.potentialTalent
);

assert.equal(
  development.ratingSource,
  "simulated"
);

assert.equal(
  development.lastProcessedDate,
  signingState.currentDate
);

pass("Signed prospect receives persistent development ratings");

const pool = updated.amateurDraft!.bonusPools.find(
  item => item.teamId === teamId
)!;

assert.equal(pool.committedMillions, 0);
assert.equal(pool.spentMillions, demand);

pass("Committed signing bonus transferred to pool expenditures");

assert.equal(
  result.signingBonusMillions,
  demand
);

assert.equal(
  result.poolChargeMillions,
  demand
);

pass("Signing bonus and bonus pool charge recorded");

for (const team of universe.teams) {
  const updatedTeam = updated.teams.find(
    item => item.id === team.id
  )!;

  assert.equal(
    updatedTeam.payrollMillions,
    team.payrollMillions
  );

  assert.equal(
    updatedTeam.payrollKnown,
    team.payrollKnown
  );
}

pass("Amateur signing bonuses do not alter MLB payroll");

assert.equal(
  updated.transactions.length,
  universe.transactions.length + 1
);

assert.equal(result.transaction.type, "signing");

assert.deepEqual(
  result.transaction.playerIds,
  [result.player.id]
);

pass("Completed signing recorded in transaction history");

assert.throws(() =>
  completeDraftSigning(
    updated,
    teamId,
    prospect.id
  )
);

pass("Completed amateur signing cannot be duplicated");

assert.throws(() =>
  completeDraftSigning(
    signingState,
    teamId,
    prospect.id
  )
);

pass("Unaccepted signing agreements cannot be finalized");

assert.throws(() =>
  completeDraftSigning(
    accepted.universe,
    nextPick.selectingTeamId,
    prospect.id
  )
);

pass("Other organizations cannot complete exclusive signing agreements");

assert.throws(() =>
  completeDraftSigning(
    {
      ...accepted.universe,
      currentDate: "2027-08-02",
    },
    teamId,
    prospect.id
  )
);

pass("Signing deadline enforced");

assert.throws(() =>
  completeDraftSigning(
    {
      ...accepted.universe,
      amateurDraft: {
        ...accepted.universe.amateurDraft!,
        bonusPools:
          accepted.universe.amateurDraft!.bonusPools.map(
            item =>
              item.teamId === teamId
                ? {
                    ...item,
                    committedMillions: 0,
                  }
                : item
          ),
      },
    },
    teamId,
    prospect.id
  )
);

pass("Unfunded signing agreements rejected");

assert.ok(
  allocateDraftPlayerId(updated) !==
  result.player.id
);

pass("Subsequent amateur signings receive different player IDs");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(updated)
  ).amateurDraft,
  updated.amateurDraft
);

pass("Completed amateur signings survive save serialization");

assert.deepEqual(
  accepted.universe,
  acceptedSnapshot
);

assert.deepEqual(
  universe,
  original
);

pass("Original franchise state remains unchanged");

console.log("Signed prospect:", result.player.name);
console.log("Professional player ID:", result.player.id);
console.log("Roster status:", result.player.rosterStatus);

console.log(
  "Signing bonus: $" +
  result.signingBonusMillions.toFixed(3) + "M"
);

console.log("ALL 20 AMATEUR SIGNING CHECKS PASSED");
