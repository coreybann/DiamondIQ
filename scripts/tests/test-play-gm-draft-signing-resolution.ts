import {
  runAIDraftSignings,
  resolveDraftSigningDeadline,
} from "../../src/lib/play-gm/resolveDraftSignings";

import {
  executeDraftSelection,
} from "../../src/lib/play-gm/executeDraftSelection";

import {
  calculateDraftSigningDemand,
  negotiateDraftSigning,
} from "../../src/lib/play-gm/negotiateDraftSigning";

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

const humanTeamId = teamId;

let current = active;

for (let index = 0; index < 600; index++) {
  const currentPick = getCurrentDraftPick(current)!;

  current = executeDraftSelection(
    current,
    currentPick.selectingTeamId,
    currentPick.id,
    draft.prospects[index].id
  ).universe;
}

const signingState = synchronizeAmateurDraftCalendar(
  {
    ...current,
    currentDate: "2027-07-13",
  },
  calendar
);

assert.equal(
  signingState.amateurDraft!.status,
  "signing-period"
);

pass("Complete draft enters signing period");

const signingSnapshot =
  structuredClone(signingState);

const ai = runAIDraftSignings(
  signingState,
  humanTeamId,
  seed
);

assert.ok(ai.signed > 0);

assert.equal(
  ai.universe.players.length,
  universe.players.length + ai.signed
);

pass("AI organizations automatically sign affordable prospects");

assert.equal(
  ai.signedPlayerIds.length,
  ai.signed
);

assert.equal(
  new Set(ai.signedPlayerIds).size,
  ai.signed
);

pass("AI signings receive unique professional player IDs");

assert.equal(
  ai.universe.amateurDraft!.signings.filter(
    item =>
      item.teamId === humanTeamId &&
      item.status !== "pending"
  ).length,
  0
);

pass("AI cannot negotiate or sign human-controlled prospects");

assert.ok(
  ai.universe.amateurDraft!.bonusPools.every(
    pool =>
      pool.committedMillions === 0 &&
      pool.spentMillions <=
        pool.allocatedMillions! + 0.000001
  )
);

pass("AI signings respect available bonus pool funds");

for (const playerId of ai.signedPlayerIds) {
  const player = ai.universe.players.find(
    item => item.id === playerId
  )!;

  assert.equal(player.rosterStatus, "minor-league");
  assert.equal(player.onFortyMan, false);
  assert.equal(player.onActiveRoster, false);

  assert.notEqual(
    player.organizationId,
    humanTeamId
  );
}

pass("AI signees enter their own minor league organizations");

const repeated = runAIDraftSignings(
  ai.universe,
  humanTeamId,
  seed
);

const previouslySigned = new Set(
  ai.signedPlayerIds
);

assert.ok(
  repeated.signedPlayerIds.every(
    id => !previouslySigned.has(id)
  )
);

assert.equal(
  repeated.universe.players.length,
  ai.universe.players.length + repeated.signed
);

const completedRecords =
  repeated.universe.amateurDraft!.signings.filter(
    item => item.status === "signed"
  );

assert.equal(
  completedRecords.length,
  ai.signed + repeated.signed
);

assert.equal(
  new Set(
    completedRecords.map(item => item.prospectId)
  ).size,
  completedRecords.length
);

assert.ok(
  repeated.universe.amateurDraft!.bonusPools.every(
    pool =>
      pool.committedMillions === 0 &&
      pool.spentMillions <=
        pool.allocatedMillions! + 0.000001
  )
);

pass("Repeated AI signing rounds cannot duplicate completed signings");

console.log(
  "Additional affordable signings:",
  repeated.signed
);

assert.throws(() =>
  resolveDraftSigningDeadline(ai.universe)
);

assert.throws(() =>
  resolveDraftSigningDeadline({
    ...ai.universe,
    currentDate: calendar.signingDeadline,
  })
);

pass("Unsigned prospects cannot be resolved before deadline passes");

const humanRecord =
  ai.universe.amateurDraft!.signings.find(
    item =>
      item.teamId === humanTeamId &&
      item.status === "pending"
  )!;

const demand = calculateDraftSigningDemand(
  ai.universe,
  humanTeamId,
  humanRecord.prospectId,
  seed
);

const accepted = negotiateDraftSigning(
  ai.universe,
  humanTeamId,
  humanRecord.prospectId,
  demand,
  seed
);

assert.equal(accepted.decision, "accepted");

const expired: GMUniverse = {
  ...accepted.universe,
  currentDate: "2027-08-02",
};

const expiredSnapshot = structuredClone(expired);

const unresolved =
  expired.amateurDraft!.signings.filter(
    item =>
      item.status === "pending" ||
      item.status === "negotiating"
  );

const resolved =
  resolveDraftSigningDeadline(expired);

assert.equal(
  resolved.unsigned,
  unresolved.length
);

pass("All unresolved signings expire after deadline");

assert.equal(
  resolved.releasedCommitmentsMillions,
  demand
);

pass("Uncompleted accepted agreements release reserved funds");

const finalDraft =
  resolved.universe.amateurDraft!;

assert.equal(finalDraft.status, "completed");

assert.ok(
  finalDraft.signings.every(
    item =>
      item.status === "signed" ||
      item.status === "unsigned"
  )
);

pass("Draft completes with no unresolved signing records");

for (const record of finalDraft.signings) {
  const amateur = finalDraft.prospects.find(
    item => item.id === record.prospectId
  )!;

  assert.equal(amateur.status, record.status);

  if (record.status === "unsigned") {
    assert.equal(amateur.signedPlayerId, null);
    assert.equal(record.playerId, null);
    assert.equal(record.signingBonusMillions, null);
  }
}

pass("Unsigned amateur prospects remain outside professional rosters");

for (const pool of finalDraft.bonusPools) {
  const before = expired.amateurDraft!.bonusPools.find(
    item => item.teamId === pool.teamId
  )!;

  const deduction = unresolved
    .filter(item => item.teamId === pool.teamId)
    .reduce((total, item) => {
      const selectedPick = finalDraft.picks.find(
        entry => entry.id === item.pickId
      )!;

      return total +
        (selectedPick.slotValueMillions ?? 0);
    }, 0);

  assert.ok(
    Math.abs(
      pool.allocatedMillions! -
      (before.allocatedMillions! - deduction)
    ) < 0.000001
  );

  assert.equal(pool.committedMillions, 0);
  assert.equal(pool.spentMillions, before.spentMillions);
}

pass("Unsigned first-ten-round slot values deducted correctly");

assert.deepEqual(
  resolved.universe.players,
  expired.players
);

assert.deepEqual(
  resolved.universe.teams,
  expired.teams
);

assert.deepEqual(
  resolved.universe.transactions,
  expired.transactions
);

pass("Deadline resolution preserves completed signings and professional rosters");

const completedAgain =
  resolveDraftSigningDeadline(resolved.universe);

assert.equal(completedAgain.unsigned, 0);
assert.equal(
  completedAgain.universe,
  resolved.universe
);

pass("Completed deadline resolution cannot deduct funds twice");

assert.throws(() =>
  runAIDraftSignings(
    signingState,
    -1,
    seed
  )
);

assert.throws(() =>
  runAIDraftSignings(
    signingState,
    humanTeamId,
    ""
  )
);

assert.throws(() =>
  runAIDraftSignings(
    expired,
    humanTeamId,
    seed
  )
);

pass("Invalid AI signing requests rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(resolved.universe)
  ).amateurDraft,
  finalDraft
);

pass("Final draft signing results survive save serialization");

for (const team of universe.teams) {
  const updated = resolved.universe.teams.find(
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

assert.deepEqual(active, snapshot);
assert.deepEqual(signingState, signingSnapshot);
assert.deepEqual(expired, expiredSnapshot);
assert.deepEqual(universe, original);

pass("MLB payroll and original franchise state preserved");

console.log("AI prospects signed:", ai.signed);
console.log("Unsigned prospects:", resolved.unsigned);

console.log(
  "Deducted slot values: $" +
  resolved.deductedSlotValuesMillions.toFixed(3) +
  "M"
);

console.log("Final draft status:", finalDraft.status);

console.log("ALL 18 DRAFT SIGNING RESOLUTION CHECKS PASSED");
