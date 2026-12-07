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
  evaluateMinorLeagueContractEligibility,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractEligibility";

const minorContractUniverse = structuredClone(universe);

const minorContractPlayer =
  minorContractUniverse.players[0];

const minorContractPlayerId = minorContractPlayer.id;
const minorContractTeamId =
  minorContractUniverse.teams[0].id;

for (const team of minorContractUniverse.teams) {
  team.playerIds = team.playerIds.filter(
    id => id !== minorContractPlayerId
  );
}

minorContractPlayer.organizationId = null;
minorContractPlayer.rosterStatus = "free-agent";
minorContractPlayer.onFortyMan = false;
minorContractPlayer.onActiveRoster = false;

delete minorContractPlayer.contractTerms;
delete minorContractPlayer.minorLeagueContract;


import type {
  GMMinorLeagueContractOffer,
} from "../../src/lib/play-gm/minorLeagueContractTypes";

import {
  validateMinorLeagueContractOffer,
} from "../../src/lib/play-gm/validateMinorLeagueContractOffer";

const offerMinimum = 0.8;

const validMinorOffer: GMMinorLeagueContractOffer = {
  playerId: minorContractPlayerId,
  teamId: minorContractTeamId,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: offerMinimum,
  nonRosterInvitation: true,
};


import {
  evaluateMinorLeagueContractDecision,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

import type {
  GMMinorLeagueDecisionContext,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

const decisionWorld = structuredClone(minorContractUniverse);
decisionWorld.players[0].age = 27;

const decisionContext: GMMinorLeagueDecisionContext = {
  minimumMajorLeagueSalaryMillions: offerMinimum,
  expectedMajorLeagueSalaryMillions: offerMinimum,
  competingMajorLeagueOffer: false,
};


import {
  executeMinorLeagueSigning,
} from "../../src/lib/play-gm/executeMinorLeagueSigning";

import {
  selectMinorLeagueContract,
} from "../../src/lib/play-gm/selectMinorLeagueContract";

import {
  expireMinorLeagueContracts,
} from "../../src/lib/play-gm/expireMinorLeagueContracts";


import {
  activateRosterPlayer,
} from "../../src/lib/play-gm/activateRosterPlayer";

import {
  validateUniverseRosters,
} from "../../src/lib/play-gm/validateUniverseRosters";

const integrationSigned = executeMinorLeagueSigning(
  decisionWorld,
  validMinorOffer,
  decisionContext
);

const integrationTeamId = validMinorOffer.teamId;
const integrationPlayerId = validMinorOffer.playerId;

const integrationWorld = structuredClone(integrationSigned);

for (const player of integrationWorld.players) {
  if (
    player.organizationId === integrationTeamId &&
    player.onActiveRoster
  ) {
    player.onActiveRoster = false;
    player.rosterStatus = "40-man";
  }
}

const integrationSnapshot = structuredClone(integrationWorld);

const integrationSelected = selectMinorLeagueContract(
  integrationWorld,
  integrationTeamId,
  integrationPlayerId
);

const integrationActivated = activateRosterPlayer(
  integrationSelected,
  integrationTeamId,
  integrationPlayerId,
  26
);

const integrationPlayer =
  integrationActivated.players.find(
    player => player.id === integrationPlayerId
  )!;

assert.equal(integrationPlayer.onFortyMan, true);
assert.equal(integrationPlayer.onActiveRoster, true);
assert.equal(integrationPlayer.rosterStatus, "active");
pass("Minor league signing can reach MLB active roster");

assert.equal(
  integrationPlayer.minorLeagueContract?.status,
  "selected"
);
pass("Selected contract history survives activation");

assert.equal(
  integrationPlayer.contractTerms?.annualSalaryMillions,
  validMinorOffer.majorLeagueSalaryMillions
);
pass("MLB contract salary survives activation");

const integrationTeam =
  integrationActivated.teams.find(
    team => team.id === integrationTeamId
  )!;

const integrationOriginalTeam =
  integrationWorld.teams.find(
    team => team.id === integrationTeamId
  )!;

assert.equal(
  integrationTeam.payrollMillions,
  integrationOriginalTeam.payrollMillions +
    validMinorOffer.majorLeagueSalaryMillions
);
pass("Selection and activation do not double-count payroll");

assert.equal(
  integrationActivated.transactions.length,
  integrationWorld.transactions.length + 2
);
pass("Selection and activation transactions preserved");

validateUniverseRosters(
  integrationActivated.teams,
  integrationActivated.players
);
pass("Completed promotion preserves universe roster integrity");

assert.deepEqual(
  integrationWorld,
  integrationSnapshot
);
pass("Promotion does not mutate original universe");

const integrationNextSeason =
  structuredClone(integrationActivated);

integrationNextSeason.season++;

assert.equal(
  expireMinorLeagueContracts(
    integrationNextSeason
  ).expirations,
  0
);
pass("Promoted player protected from minor league expiration");

console.log();
console.log("MINOR LEAGUE CONTRACT INTEGRATION: PASS");
