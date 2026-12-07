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

const executionSnapshot =
  structuredClone(negotiationWorld);

const acceptedWorld = executeContractExtension(
  negotiationWorld,
  marketOffer,
  4
);

const acceptedOffer =
  acceptedWorld.contractExtensionOffers!.at(-1)!;

assert.equal(acceptedOffer.status, "accepted");
pass("Accepted extension stored persistently");

assert.equal(acceptedOffer.playerId, extensionPlayerId);
assert.equal(acceptedOffer.teamId, extensionTeamId);
pass("Extension linked to correct player and organization");

assert.equal(acceptedOffer.years, marketOffer.years);
assert.equal(
  acceptedOffer.annualSalaryMillions,
  marketOffer.annualSalaryMillions
);
pass("Accepted contract terms preserved");

assert.equal(
  acceptedOffer.startSeason,
  marketOffer.startSeason
);
pass("Future contract start season preserved");

assert.equal(
  acceptedOffer.decisionDate,
  negotiationWorld.currentDate
);
pass("Extension acceptance date recorded");

assert.deepEqual(
  acceptedWorld.players,
  negotiationWorld.players
);
pass("Existing player contracts and roster statuses preserved");

assert.deepEqual(
  acceptedWorld.teams,
  negotiationWorld.teams
);
pass("Current team payroll remains unchanged");

assert.equal(
  acceptedWorld.transactions.length,
  negotiationWorld.transactions.length + 1
);
pass("Accepted extension creates signing transaction");

assert.throws(() =>
  executeContractExtension(
    acceptedWorld,
    marketOffer,
    4
  )
);
pass("Duplicate overlapping extension rejected");

const executionLowOffer = {
  ...marketOffer,
  annualSalaryMillions: Number(
    (marketOffer.annualSalaryMillions * 0.75).toFixed(3)
  ),
};

const counterWorld = executeContractExtension(
  negotiationWorld,
  executionLowOffer,
  4
);

const storedCounter =
  counterWorld.contractExtensionOffers!.at(-1)!;

assert.equal(storedCounter.status, "countered");
assert.ok(storedCounter.counteroffer);
pass("Counteroffer stored persistently");

assert.deepEqual(
  counterWorld.transactions,
  negotiationWorld.transactions
);
pass("Unaccepted counteroffer creates no signing transaction");

const resolvedWorld =
  resolveContractExtensionCounteroffer(
    counterWorld,
    extensionTeamId,
    storedCounter.id,
    "accept"
  );

const resolvedOffer =
  resolvedWorld.contractExtensionOffers!.find(
    offer => offer.id === storedCounter.id
  )!;

assert.equal(resolvedOffer.status, "accepted");
pass("Organization can accept player counteroffer");

assert.equal(
  resolvedOffer.annualSalaryMillions,
  storedCounter.counteroffer.annualSalaryMillions
);
assert.equal(
  resolvedOffer.years,
  storedCounter.counteroffer.years
);
pass("Accepted counteroffer uses revised terms");

assert.equal(
  resolvedWorld.transactions.length,
  counterWorld.transactions.length + 1
);
pass("Counteroffer acceptance creates signing transaction");

assert.throws(() =>
  resolveContractExtensionCounteroffer(
    resolvedWorld,
    extensionTeamId,
    storedCounter.id,
    "accept"
  )
);
pass("Duplicate counteroffer acceptance rejected");

const withdrawnWorld =
  resolveContractExtensionCounteroffer(
    counterWorld,
    extensionTeamId,
    storedCounter.id,
    "withdraw"
  );

assert.equal(
  withdrawnWorld.contractExtensionOffers!.at(-1)!.status,
  "withdrawn"
);
pass("Organization can withdraw counteroffer");

assert.deepEqual(
  withdrawnWorld.transactions,
  counterWorld.transactions
);
pass("Withdrawn offer creates no signing transaction");

assert.doesNotThrow(() =>
  executeContractExtension(
    withdrawnWorld,
    marketOffer,
    4
  )
);
pass("Withdrawal permits future negotiations");

assert.throws(() =>
  resolveContractExtensionCounteroffer(
    counterWorld,
    -1,
    storedCounter.id,
    "accept"
  )
);
pass("Unauthorized counteroffer acceptance rejected");

assert.throws(() =>
  resolveContractExtensionCounteroffer(
    counterWorld,
    extensionTeamId,
    "missing-offer",
    "accept"
  )
);
pass("Unknown counteroffer rejected");

const rejectedWorld = executeContractExtension(
  negotiationWorld,
  {
    ...marketOffer,
    years: 1,
    annualSalaryMillions: 0.8,
  },
  4
);

assert.equal(
  rejectedWorld.contractExtensionOffers!.at(-1)!.status,
  "rejected"
);
pass("Rejected negotiation recorded");

assert.deepEqual(
  rejectedWorld.transactions,
  negotiationWorld.transactions
);
pass("Rejected offer creates no signing transaction");

assert.equal(storedCounter.status, "countered");
pass("Counteroffer resolution preserves original record");

assert.deepEqual(
  negotiationWorld,
  executionSnapshot
);
pass("Extension execution preserves original universe");

console.log();
console.log("CONTRACT EXTENSION EXECUTION: PASS");
