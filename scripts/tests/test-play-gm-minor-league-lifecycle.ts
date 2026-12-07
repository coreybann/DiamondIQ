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

const lifecycleSigned = executeMinorLeagueSigning(
  decisionWorld,
  validMinorOffer,
  decisionContext
);

const lifecycleSnapshot = structuredClone(lifecycleSigned);
const lifecycleTeamId = validMinorOffer.teamId;
const lifecyclePlayerId = validMinorOffer.playerId;

const lifecyclePayroll = lifecycleSigned.teams.find(
  team => team.id === lifecycleTeamId
)!.payrollMillions;

const lifecycleSelected = selectMinorLeagueContract(
  lifecycleSigned,
  lifecycleTeamId,
  lifecyclePlayerId
);

const lifecyclePlayer = lifecycleSelected.players.find(
  player => player.id === lifecyclePlayerId
)!;

assert.equal(lifecyclePlayer.onFortyMan, true);
pass("Selected player added to 40-man roster");

assert.equal(lifecyclePlayer.onActiveRoster, false);
pass("Selection does not automatically activate player");

assert.equal(lifecyclePlayer.rosterStatus, "40-man");
pass("Selected player receives MLB roster status");

assert.equal(
  lifecyclePlayer.minorLeagueContract?.status,
  "selected"
);
pass("Minor league contract marked selected");

assert.equal(
  lifecyclePlayer.salaryMillions,
  validMinorOffer.majorLeagueSalaryMillions
);
pass("Agreed MLB salary applied");

assert.equal(lifecyclePlayer.salaryType, "simulated");
pass("MLB salary classified correctly");

assert.equal(
  lifecyclePlayer.contractTerms?.annualSalaryMillions,
  validMinorOffer.majorLeagueSalaryMillions
);
pass("Major league contract terms created");

assert.equal(
  lifecyclePlayer.contractTerms?.endSeason,
  lifecycleSelected.season
);
pass("Major league contract season recorded");

assert.equal(
  lifecycleSelected.teams.find(
    team => team.id === lifecycleTeamId
  )!.payrollMillions,
  lifecyclePayroll + validMinorOffer.majorLeagueSalaryMillions
);
pass("MLB payroll updated exactly once");

assert.equal(
  lifecycleSelected.transactions.length,
  lifecycleSigned.transactions.length + 1
);
pass("Contract selection transaction recorded");

assert.throws(() =>
  selectMinorLeagueContract(
    lifecycleSelected,
    lifecycleTeamId,
    lifecyclePlayerId
  )
);
pass("Duplicate contract selection rejected");

assert.throws(() =>
  selectMinorLeagueContract(
    lifecycleSigned,
    lifecycleSigned.teams.find(
      team => team.id !== lifecycleTeamId
    )!.id,
    lifecyclePlayerId
  )
);
pass("Selection by another organization rejected");

const lifecycleFull = structuredClone(lifecycleSigned);

const lifecycleFullTeam = lifecycleFull.teams.find(
  team => team.id === lifecycleTeamId
)!;

const lifecycleFortyCount = lifecycleFull.players.filter(
  player =>
    player.organizationId === lifecycleTeamId &&
    player.onFortyMan
).length;

for (let i = lifecycleFortyCount; i < 40; i++) {
  const id = 880000 + i;

  lifecycleFull.players.push({
    ...structuredClone(lifecyclePlayer),
    id,
    name: "Synthetic Roster Player " + i,
  });

  lifecycleFullTeam.playerIds.push(id);
}

assert.throws(() =>
  selectMinorLeagueContract(
    lifecycleFull,
    lifecycleTeamId,
    lifecyclePlayerId
  )
);
pass("Full 40-man roster blocks selection");

assert.equal(
  expireMinorLeagueContracts(lifecycleSigned).expirations,
  0
);
pass("Current-season contract remains active");

const lifecycleNextSeason = structuredClone(lifecycleSigned);
lifecycleNextSeason.season++;
lifecycleNextSeason.currentDate = "2027-11-05";

const lifecycleExpired =
  expireMinorLeagueContracts(lifecycleNextSeason);

assert.equal(lifecycleExpired.expirations, 1);
pass("Expired minor league contract processed");

const lifecycleFreeAgent =
  lifecycleExpired.universe.players.find(
    player => player.id === lifecyclePlayerId
  )!;

assert.equal(lifecycleFreeAgent.organizationId, null);
assert.equal(lifecycleFreeAgent.rosterStatus, "free-agent");
pass("Expired player returns to free agency");

assert.equal(
  lifecycleFreeAgent.minorLeagueContract?.status,
  "expired"
);
pass("Expired contract status preserved");

assert.equal(
  lifecycleExpired.universe.teams.find(
    team => team.id === lifecycleTeamId
  )!.playerIds.includes(lifecyclePlayerId),
  false
);
pass("Expired player removed from organization");

assert.equal(
  lifecycleExpired.universe.teams.find(
    team => team.id === lifecycleTeamId
  )!.payrollMillions,
  lifecyclePayroll
);
pass("Expiration preserves MLB payroll");

assert.equal(
  lifecycleExpired.universe.transactions.length,
  lifecycleNextSeason.transactions.length + 1
);
pass("Expiration transaction recorded");

assert.equal(
  expireMinorLeagueContracts(
    lifecycleExpired.universe
  ).expirations,
  0
);
pass("Expiration processing is idempotent");

const lifecycleSelectedNext =
  structuredClone(lifecycleSelected);

lifecycleSelectedNext.season++;

assert.equal(
  expireMinorLeagueContracts(
    lifecycleSelectedNext
  ).expirations,
  0
);
pass("Selected MLB contracts protected from minor league expiration");

assert.deepEqual(lifecycleSigned, lifecycleSnapshot);
pass("Original universe remains unchanged");

console.log();
console.log("MINOR LEAGUE CONTRACT LIFECYCLE: PASS");
