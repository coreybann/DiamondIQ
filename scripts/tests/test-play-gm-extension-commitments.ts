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
  getEarliestExtensionStartSeason,
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "../../src/lib/play-gm/validateContractExtensionOffer";

const offerWorld = structuredClone(extensionWorld);

delete offerWorld.players[0].contractTerms;
delete offerWorld.players[0].contractOption;
offerWorld.contractExtensionOffers = [];

const validExtensionOffer: GMContractExtensionProposal = {
  playerId: extensionPlayerId,
  teamId: extensionTeamId,
  startSeason: offerWorld.season + 1,
  years: 5,
  annualSalaryMillions: 15,
};


import {
  evaluateContractExtensionDecision,
} from "../../src/lib/play-gm/evaluateContractExtensionDecision";

import {
  evaluateContractExtensionValue,
} from "../../src/lib/play-gm/evaluateContractExtensionValue";

const negotiationWorld = structuredClone(offerWorld);

negotiationWorld.players[0].age = 26;
negotiationWorld.players[0].salaryMillions = 5;

const negotiationSnapshot =
  structuredClone(negotiationWorld);

const negotiationValue =
  evaluateContractExtensionValue(
    negotiationWorld,
    extensionPlayerId,
    4
  );

const marketOffer: GMContractExtensionProposal = {
  ...validExtensionOffer,
  years: negotiationValue.recommendedYears,
  annualSalaryMillions:
    negotiationValue.recommendedAnnualSalaryMillions,
};


import {
  executeContractExtension,
  resolveContractExtensionCounteroffer,
} from "../../src/lib/play-gm/executeContractExtension";


import {
  getContractExtensionCommitments,
} from "../../src/lib/play-gm/getContractExtensionCommitments";

import {
  activateContractExtensions,
} from "../../src/lib/play-gm/activateContractExtensions";

const commitmentWorld = executeContractExtension(
  negotiationWorld,
  marketOffer,
  4
);

const commitmentSnapshot =
  structuredClone(commitmentWorld);

const commitments = getContractExtensionCommitments(
  commitmentWorld,
  extensionTeamId
);

assert.equal(commitments.length, marketOffer.years);
pass("Future extension years included in payroll commitments");

assert.equal(
  commitments[0].season,
  marketOffer.startSeason
);
pass("Payroll commitment begins in correct season");

assert.equal(
  commitments.at(-1)!.season,
  marketOffer.startSeason + marketOffer.years - 1
);
pass("Final guaranteed season calculated correctly");

assert.ok(commitments.every(
  entry =>
    entry.committedMillions ===
      marketOffer.annualSalaryMillions &&
    entry.playerCount === 1
));
pass("Annual guaranteed payroll calculated correctly");

assert.equal(
  activateContractExtensions(
    commitmentWorld
  ).activations,
  0
);
pass("Extension cannot activate prematurely");

const commitmentDue =
  structuredClone(commitmentWorld);

commitmentDue.season = marketOffer.startSeason;

const previousPlayer = commitmentDue.players.find(
  player => player.id === extensionPlayerId
)!;

const previousSalary = previousPlayer.salaryMillions ?? 0;

const previousTeam = commitmentDue.teams.find(
  team => team.id === extensionTeamId
)!;

const previousPayroll = previousTeam.payrollMillions;

const activated = activateContractExtensions(
  commitmentDue
);

assert.equal(activated.activations, 1);
pass("Accepted extension activates in start season");

const activatedPlayer = activated.universe.players.find(
  player => player.id === extensionPlayerId
)!;

assert.equal(
  activatedPlayer.salaryMillions,
  marketOffer.annualSalaryMillions
);
pass("Extension salary applied to player");

assert.equal(
  activatedPlayer.contractTerms?.startSeason,
  marketOffer.startSeason
);

assert.equal(
  activatedPlayer.contractTerms?.endSeason,
  marketOffer.startSeason + marketOffer.years - 1
);
pass("Guaranteed MLB contract terms activated");

assert.equal(
  activatedPlayer.contractTerms?.guaranteedYears,
  marketOffer.years
);
pass("Guaranteed contract duration preserved");

assert.equal(
  activatedPlayer.organizationId,
  extensionTeamId
);
pass("Player ownership preserved");

assert.equal(
  activatedPlayer.onActiveRoster,
  previousPlayer.onActiveRoster
);
pass("Roster assignment preserved");

const activatedTeam = activated.universe.teams.find(
  team => team.id === extensionTeamId
)!;

assert.equal(
  activatedTeam.payrollMillions,
  Number((
    previousPayroll -
    previousSalary +
    marketOffer.annualSalaryMillions
  ).toFixed(3))
);
pass("Payroll adjusted by salary difference only");

assert.equal(
  activated.universe.contractExtensionOffers!
    .at(-1)!.activatedSeason,
  marketOffer.startSeason
);
pass("Extension activation recorded");

assert.equal(
  activateContractExtensions(
    activated.universe
  ).activations,
  0
);
pass("Extension cannot activate twice");

assert.equal(
  getContractExtensionCommitments(
    activated.universe,
    extensionTeamId
  ).length,
  marketOffer.years - 1
);
pass("Current season excluded from future commitments");

assert.equal(
  activated.universe.transactions.length,
  commitmentDue.transactions.length + 1
);
pass("Contract activation transaction recorded");

const overlapWorld = structuredClone(commitmentDue);

overlapWorld.players[0].contractTerms = {
  startSeason: overlapWorld.season - 1,
  endSeason: overlapWorld.season + 1,
  guaranteedYears: 3,
  annualSalaryMillions: 5,
  signedDate: overlapWorld.currentDate,
  source: "simulated-contract",
};

assert.throws(() =>
  activateContractExtensions(overlapWorld)
);
pass("Overlapping existing contract blocks activation");

const overdueWorld = structuredClone(commitmentDue);
overdueWorld.season++;

assert.throws(() =>
  activateContractExtensions(overdueWorld)
);
pass("Overdue extension flagged for review");

const unacceptedWorld = structuredClone(commitmentDue);

unacceptedWorld.contractExtensionOffers!
  .at(-1)!.status = "countered";

assert.equal(
  activateContractExtensions(
    unacceptedWorld
  ).activations,
  0
);
pass("Unaccepted extension cannot activate");

assert.equal(
  getContractExtensionCommitments(
    unacceptedWorld,
    extensionTeamId
  ).length,
  0
);
pass("Unaccepted offers excluded from future payroll");

assert.deepEqual(
  commitmentWorld,
  commitmentSnapshot
);
pass("Original universe remains unchanged");

console.log();
console.log("CONTRACT EXTENSION COMMITMENTS: PASS");
