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
  calculateRuleFiveProfessionalSeasons,
  initializeRuleFiveProfessionalService,
  registerRuleFiveProfessionalSigning,
  refreshRuleFiveProfessionalService,
} from "../../src/lib/play-gm/trackRuleFiveProfessionalService";

const serviceWorld = structuredClone(ruleFiveWorld);
serviceWorld.currentDate = "2027-12-01";

delete serviceWorld.ruleFiveProfessionalService;

const serviceSnapshot = structuredClone(serviceWorld);

const serviceInitialized =
  initializeRuleFiveProfessionalService(serviceWorld);

assert.equal(
  serviceInitialized.ruleFiveProfessionalService!.length,
  serviceWorld.players.length
);
pass("Professional service initialized for all players");

assert.ok(
  serviceInitialized.ruleFiveProfessionalService!.every(
    record =>
      record.source === "unknown" &&
      record.completedProfessionalSeasons === null
  )
);
pass("Unknown historical service is not fabricated");

assert.deepEqual(
  initializeRuleFiveProfessionalService(serviceInitialized),
  serviceInitialized
);
pass("Repeated initialization creates no duplicate records");

assert.equal(
  calculateRuleFiveProfessionalSeasons(
    "2023-07-01",
    "2023-09-30"
  ),
  0
);
pass("Incomplete professional season not counted");

assert.equal(
  calculateRuleFiveProfessionalSeasons(
    "2023-07-01",
    "2023-10-01"
  ),
  1
);
pass("First completed professional season counted");

assert.equal(
  calculateRuleFiveProfessionalSeasons(
    "2023-11-01",
    "2023-12-01"
  ),
  0
);
pass("Offseason signing begins service next season");

assert.equal(
  calculateRuleFiveProfessionalSeasons(
    "2023-11-01",
    "2024-10-01"
  ),
  1
);
pass("Offseason signing accrues following season");

assert.equal(
  calculateRuleFiveProfessionalSeasons(
    "2022-07-01",
    "2027-12-01"
  ),
  6
);
pass("Multi-season professional service calculated");

const serviceSigned =
  registerRuleFiveProfessionalSigning(
    serviceInitialized,
    ruleFivePlayerId,
    "2023-07-01",
    18,
    "simulated"
  );

const serviceRecord =
  serviceSigned.ruleFiveProfessionalService!.find(
    record => record.playerId === ruleFivePlayerId
  )!;

assert.equal(serviceRecord.completedProfessionalSeasons, 5);
pass("Professional signing history registered");

assert.equal(serviceRecord.ageAtFirstProfessionalSigning, 18);
pass("Original professional signing age preserved");

assert.equal(
  isRuleFiveDraftSelectable(
    serviceSigned,
    ruleFiveTeamId,
    ruleFivePlayerId
  ),
  true
);
pass("Registered service integrates with draft eligibility");

assert.throws(() =>
  registerRuleFiveProfessionalSigning(
    serviceSigned,
    ruleFivePlayerId,
    "2024-07-01",
    19,
    "simulated"
  )
);
pass("Existing professional signing cannot be overwritten");

const serviceNextYear = structuredClone(serviceSigned);
serviceNextYear.currentDate = "2028-12-01";

const serviceRefreshed =
  refreshRuleFiveProfessionalService(serviceNextYear);

assert.equal(
  serviceRefreshed.ruleFiveProfessionalService!.find(
    record => record.playerId === ruleFivePlayerId
  )!.completedProfessionalSeasons,
  6
);
pass("Professional service advances across seasons");

assert.deepEqual(
  refreshRuleFiveProfessionalService(serviceRefreshed),
  serviceRefreshed
);
pass("Repeated refresh prevents duplicate service accrual");

const serviceSourced = structuredClone(serviceSigned);

const sourcedRecord =
  serviceSourced.ruleFiveProfessionalService!.find(
    record => record.playerId === ruleFivePlayerId
  )!;

sourcedRecord.source = "sourced";
sourcedRecord.completedProfessionalSeasons = 3;

serviceSourced.currentDate = "2028-12-01";

assert.equal(
  refreshRuleFiveProfessionalService(serviceSourced)
    .ruleFiveProfessionalService!.find(
      record => record.playerId === ruleFivePlayerId
    )!.completedProfessionalSeasons,
  3
);
pass("Sourced professional service totals preserved");

const serviceDuplicate =
  structuredClone(serviceInitialized);

serviceDuplicate.ruleFiveProfessionalService!.push(
  structuredClone(
    serviceDuplicate.ruleFiveProfessionalService![0]
  )
);

assert.throws(() =>
  initializeRuleFiveProfessionalService(serviceDuplicate)
);
pass("Duplicate professional service records rejected");

assert.throws(() =>
  calculateRuleFiveProfessionalSeasons(
    "2028-07-01",
    "2027-12-01"
  )
);
pass("Future signing date rejected");

assert.throws(() =>
  calculateRuleFiveProfessionalSeasons(
    "2023-02-30",
    "2027-12-01"
  )
);
pass("Invalid calendar date rejected");

assert.throws(() =>
  registerRuleFiveProfessionalSigning(
    serviceInitialized,
    ruleFivePlayerId,
    "2023-07-01",
    15,
    "simulated"
  )
);
pass("Invalid professional signing age rejected");

assert.throws(() =>
  registerRuleFiveProfessionalSigning(
    serviceInitialized,
    -1,
    "2023-07-01",
    18,
    "simulated"
  )
);
pass("Unknown player signing rejected");

assert.deepEqual(serviceWorld, serviceSnapshot);
pass("Professional service processing preserves original universe");

console.log();
console.log("RULE 5 PROFESSIONAL SERVICE: PASS");
