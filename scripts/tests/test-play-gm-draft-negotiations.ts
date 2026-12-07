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

const signingSnapshot =
  structuredClone(signingState);

const demand = calculateDraftSigningDemand(
  signingState,
  teamId,
  prospect.id,
  seed
);

assert.ok(Number.isFinite(demand));
assert.ok(demand > 0);

pass("Individual prospect signing demand generated");

assert.equal(
  calculateDraftSigningDemand(
    signingState,
    teamId,
    prospect.id,
    seed
  ),
  demand
);

pass("Signing demands are deterministic");

const rejected = negotiateDraftSigning(
  signingState,
  teamId,
  prospect.id,
  Number((demand * 0.5).toFixed(6)),
  seed
);

assert.equal(rejected.decision, "rejected");
assert.equal(rejected.signing.status, "negotiating");
assert.equal(rejected.signing.signingBonusMillions, null);

pass("Insufficient signing bonus offers rejected");

assert.deepEqual(
  rejected.universe.amateurDraft!.bonusPools,
  signingState.amateurDraft!.bonusPools
);

pass("Rejected offers do not reserve bonus pool funds");

const countered = negotiateDraftSigning(
  signingState,
  teamId,
  prospect.id,
  Number((demand * 0.9).toFixed(6)),
  seed
);

assert.equal(countered.decision, "countered");
assert.equal(countered.counterofferMillions, demand);

pass("Competitive offers generate prospect counteroffers");

assert.deepEqual(
  countered.universe.amateurDraft!.bonusPools,
  signingState.amateurDraft!.bonusPools
);

pass("Counteroffers do not prematurely reserve funds");

assert.throws(() =>
  negotiateDraftSigning(
    countered.universe,
    teamId,
    prospect.id,
    demand,
    seed
  )
);

pass("Repeated same-day negotiations prevented");

const accepted = negotiateDraftSigning(
  {
    ...countered.universe,
    currentDate: "2027-07-14",
  },
  teamId,
  prospect.id,
  demand,
  seed
);

assert.equal(accepted.decision, "accepted");
assert.equal(accepted.signing.signingBonusMillions, demand);
assert.equal(accepted.signing.negotiationAttempts, 2);

pass("Acceptable signing agreement successfully negotiated");

const acceptedPool =
  accepted.universe.amateurDraft!.bonusPools.find(
    item => item.teamId === teamId
  )!;

assert.equal(
  acceptedPool.committedMillions,
  demand
);

assert.equal(acceptedPool.spentMillions, 0);

pass("Accepted agreements reserve funds without spending them");

assert.equal(
  accepted.signing.bonusDemandMillions,
  demand
);

assert.equal(
  calculateDraftSigningDemand(
    accepted.universe,
    teamId,
    prospect.id,
    "different-seed"
  ),
  demand
);

pass("Stored signing demands cannot be rerolled");

assert.throws(() =>
  negotiateDraftSigning(
    {
      ...accepted.universe,
      currentDate: "2027-07-15",
    },
    teamId,
    prospect.id,
    demand,
    seed
  )
);

pass("Accepted agreements cannot be renegotiated or double committed");

assert.throws(() =>
  negotiateDraftSigning(
    signingState,
    teamId,
    prospect.id,
    1000,
    seed
  )
);

pass("Offers exceeding available bonus pools rejected");

assert.throws(() =>
  negotiateDraftSigning(
    signingState,
    nextPick.selectingTeamId,
    prospect.id,
    demand,
    seed
  )
);

pass("Exclusive organization signing rights enforced");

assert.throws(() =>
  negotiateDraftSigning(
    selected.universe,
    teamId,
    prospect.id,
    demand,
    seed
  )
);

assert.throws(() =>
  negotiateDraftSigning(
    {
      ...signingState,
      currentDate: "2027-08-02",
    },
    teamId,
    prospect.id,
    demand,
    seed
  )
);

pass("Negotiations restricted to permitted signing period");

for (const invalid of [
  -1,
  0,
  Infinity,
  NaN,
]) {
  assert.throws(() =>
    negotiateDraftSigning(
      signingState,
      teamId,
      prospect.id,
      invalid,
      seed
    )
  );
}

pass("Invalid signing bonus offers rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(accepted.universe)
  ).amateurDraft,
  accepted.universe.amateurDraft
);

pass("Negotiation agreements survive save serialization");

assert.equal(accepted.signing.playerId, null);
assert.equal(accepted.signing.signedDate, null);

assert.equal(
  accepted.universe.amateurDraft!.prospects.find(
    item => item.id === prospect.id
  )?.status,
  "drafted"
);

assert.deepEqual(accepted.universe.players, universe.players);
assert.deepEqual(accepted.universe.teams, universe.teams);
assert.deepEqual(
  accepted.universe.transactions,
  universe.transactions
);

assert.deepEqual(signingState, signingSnapshot);
assert.deepEqual(active, snapshot);
assert.deepEqual(universe, original);

pass("Negotiations preserve professional rosters, payroll and original state");

console.log(
  "Prospect signing demand: $" +
  demand.toFixed(3) + "M"
);

console.log(
  "Committed bonus pool funds: $" +
  acceptedPool.committedMillions.toFixed(3) + "M"
);

console.log("ALL 17 DRAFT NEGOTIATION CHECKS PASSED");
