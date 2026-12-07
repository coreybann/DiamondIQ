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


import {
  evaluateContractExtensionEligibility,
} from "../../src/lib/play-gm/evaluateContractExtensionEligibility";

const extensionWorld = structuredClone(universe);
const extensionPlayer = extensionWorld.players[0];
const extensionPlayerId = extensionPlayer.id;
const extensionTeamId = extensionPlayer.organizationId!;

extensionPlayer.onFortyMan = true;
extensionPlayer.onActiveRoster = true;
extensionPlayer.rosterStatus = "active";


import {
  evaluateRuleFiveEligibility,
  isRuleFiveDraftSelectable,
} from "../../src/lib/play-gm/evaluateRuleFiveEligibility";

const ruleFiveWorld = structuredClone(extensionWorld);

const ruleFivePlayer = ruleFiveWorld.players[0];
const ruleFivePlayerId = ruleFivePlayer.id;
const ruleFiveTeamId = ruleFivePlayer.organizationId!;

ruleFivePlayer.onFortyMan = false;
ruleFivePlayer.onActiveRoster = false;
ruleFivePlayer.rosterStatus = "minor-league";

ruleFiveWorld.ruleFiveProfessionalService = [{
  playerId: ruleFivePlayerId,
  firstProfessionalSigningDate: "2022-07-01",
  ageAtFirstProfessionalSigning: 18,
  completedProfessionalSeasons: 5,
  source: "simulated",
}];


import {
  buildRuleFiveOrganizationPool,
  buildRuleFiveLeaguePools,
  getRuleFiveAvailablePlayers,
} from "../../src/lib/play-gm/buildRuleFivePlayerPools";

const poolWorld = structuredClone(ruleFiveWorld);

const poolTeam = poolWorld.teams.find(
  team => team.id === ruleFiveTeamId
)!;

const poolOtherTeam = poolWorld.teams.find(
  team => team.id !== ruleFiveTeamId
)!;

const poolProtectedPlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    player.id !== ruleFivePlayerId
)!;

poolProtectedPlayer.onFortyMan = true;

const poolIneligiblePlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    player.id !== ruleFivePlayerId &&
    player.id !== poolProtectedPlayer.id
)!;

poolIneligiblePlayer.onFortyMan = false;
poolIneligiblePlayer.onActiveRoster = false;
poolIneligiblePlayer.rosterStatus = "minor-league";

poolWorld.ruleFiveProfessionalService!.push({
  playerId: poolIneligiblePlayer.id,
  firstProfessionalSigningDate: "2026-07-01",
  ageAtFirstProfessionalSigning: 18,
  completedProfessionalSeasons: 1,
  source: "simulated",
});

const poolUnknownPlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    ![
      ruleFivePlayerId,
      poolProtectedPlayer.id,
      poolIneligiblePlayer.id,
    ].includes(player.id)
)!;

poolUnknownPlayer.onFortyMan = false;
poolUnknownPlayer.onActiveRoster = false;
poolUnknownPlayer.rosterStatus = "minor-league";

const poolOtherPlayer = poolWorld.players.find(
  player => player.organizationId === poolOtherTeam.id
)!;

poolOtherPlayer.onFortyMan = false;
poolOtherPlayer.onActiveRoster = false;
poolOtherPlayer.rosterStatus = "minor-league";

poolWorld.ruleFiveProfessionalService!.push({
  playerId: poolOtherPlayer.id,
  firstProfessionalSigningDate: "2021-07-01",
  ageAtFirstProfessionalSigning: 19,
  completedProfessionalSeasons: 5,
  source: "simulated",
});

const poolSnapshot = structuredClone(poolWorld);

const organizationPool =
  buildRuleFiveOrganizationPool(
    poolWorld,
    poolTeam.id
  );

assert.ok(
  organizationPool.exposedPlayers.some(
    record => record.playerId === ruleFivePlayerId
  )
);
pass("Eligible unprotected player enters exposed pool");

assert.ok(
  organizationPool.protectedPlayers.some(
    record => record.playerId === poolProtectedPlayer.id
  )
);
pass("40-man player enters protected pool");

assert.ok(
  organizationPool.ineligiblePlayers.some(
    record => record.playerId === poolIneligiblePlayer.id
  )
);
pass("Insufficient service enters ineligible pool");

assert.ok(
  organizationPool.unknownServicePlayers.some(
    record => record.playerId === poolUnknownPlayer.id
  )
);
pass("Unknown professional service classified separately");

const organizationRecords = [
  ...organizationPool.protectedPlayers,
  ...organizationPool.exposedPlayers,
  ...organizationPool.ineligiblePlayers,
  ...organizationPool.unknownServicePlayers,
];

assert.equal(
  organizationRecords.length,
  poolTeam.playerIds.length
);
pass("Every organization player classified");

assert.equal(
  new Set(
    organizationRecords.map(record => record.playerId)
  ).size,
  organizationRecords.length
);
pass("Player classifications are mutually exclusive");

const leaguePools =
  buildRuleFiveLeaguePools(poolWorld);

assert.equal(leaguePools.length, 30);
pass("All 30 MLB organization pools generated");

assert.equal(
  new Set(leaguePools.map(pool => pool.teamId)).size,
  30
);
pass("League organization pools are unique");

const availablePlayers =
  getRuleFiveAvailablePlayers(
    poolWorld,
    poolTeam.id
  );

assert.ok(
  availablePlayers.some(
    record => record.playerId === poolOtherPlayer.id
  )
);
pass("Eligible opposing organization player available");

assert.ok(
  availablePlayers.every(
    record => record.organizationId !== poolTeam.id
  )
);
pass("Selecting organization cannot draft its own players");

assert.ok(
  availablePlayers.every(
    record => record.eligible && !record.protected
  )
);
pass("Available pool contains only exposed eligible players");

assert.ok(
  !availablePlayers.some(
    record => record.playerId === poolUnknownPlayer.id
  )
);
pass("Unknown service players excluded from draft availability");

const poolNewProtection = structuredClone(poolWorld);

poolNewProtection.players.find(
  player => player.id === poolOtherPlayer.id
)!.onFortyMan = true;

assert.ok(
  !getRuleFiveAvailablePlayers(
    poolNewProtection,
    poolTeam.id
  ).some(
    record => record.playerId === poolOtherPlayer.id
  )
);
pass("New 40-man protection removes player from available pool");

assert.deepEqual(
  buildRuleFiveLeaguePools(poolWorld),
  leaguePools
);
pass("Repeated pool generation produces consistent results");

assert.throws(() =>
  buildRuleFiveOrganizationPool(poolWorld, -1)
);
pass("Unknown organization rejected");

assert.throws(() =>
  getRuleFiveAvailablePlayers(poolWorld, -1)
);
pass("Unknown selecting organization rejected");

const poolDuplicate = structuredClone(poolWorld);

poolDuplicate.teams.find(
  team => team.id === poolTeam.id
)!.playerIds.push(ruleFivePlayerId);

assert.throws(() =>
  buildRuleFiveOrganizationPool(
    poolDuplicate,
    poolTeam.id
  )
);
pass("Duplicate roster membership rejected");

const poolWrongOwner = structuredClone(poolWorld);

poolWrongOwner.players.find(
  player => player.id === ruleFivePlayerId
)!.organizationId = poolOtherTeam.id;

assert.throws(() =>
  buildRuleFiveOrganizationPool(
    poolWrongOwner,
    poolTeam.id
  )
);
pass("Inconsistent player ownership rejected");

const poolMissingTeam = structuredClone(poolWorld);
poolMissingTeam.teams.pop();

assert.throws(() =>
  buildRuleFiveLeaguePools(poolMissingTeam)
);
pass("Incomplete MLB organization structure rejected");

assert.deepEqual(poolWorld, poolSnapshot);
pass("Pool generation preserves original universe");

console.log();
console.log("RULE 5 PLAYER POOLS: PASS");
