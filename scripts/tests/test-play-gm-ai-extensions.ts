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
  runAIContractExtensions,
} from "../../src/lib/play-gm/runAIContractExtensions";

const aiExtensionWorld =
  structuredClone(negotiationWorld);

aiExtensionWorld.currentDate = "2027-06-08";
aiExtensionWorld.contractExtensionOffers = [];

for (const team of aiExtensionWorld.teams) {
  team.payrollKnown = true;
  team.payrollMillions = 100;
  team.payrollBudgetMillions = 250;
  delete team.ownershipBudget;
}

const aiExtensionProjections: {
  playerId: number;
  projectedWar: number;
}[] = [];

for (const team of aiExtensionWorld.teams) {
  const player = aiExtensionWorld.players.find(
    entry => entry.organizationId === team.id
  )!;

  player.age = 26;
  player.salaryMillions = 5;
  player.onFortyMan = true;
  player.rosterStatus = "active";
  player.onActiveRoster = true;

  delete player.contractTerms;
  delete player.contractOption;
  delete player.minorLeagueContract;

  aiExtensionProjections.push({
    playerId: player.id,
    projectedWar: 4,
  });
}

const aiExtensionSnapshot =
  structuredClone(aiExtensionWorld);

const aiExtensionResult = runAIContractExtensions(
  aiExtensionWorld,
  extensionTeamId,
  aiExtensionProjections
);

assert.equal(aiExtensionResult.offers, 3);
pass("AI extension round respects league offer limit");

assert.ok(aiExtensionResult.accepted > 0);
pass("AI organizations successfully negotiate extensions");

const aiExtensionOffers =
  aiExtensionResult.universe.contractExtensionOffers!;

assert.ok(aiExtensionOffers.every(
  offer => offer.teamId !== extensionTeamId
));
pass("Human organization excluded from AI negotiations");

assert.ok(aiExtensionOffers.every(
  offer =>
    aiExtensionResult.universe.players.find(
      player => player.id === offer.playerId
    )?.organizationId === offer.teamId
));
pass("AI negotiates only with its own players");

assert.equal(
  new Set(
    aiExtensionOffers.map(offer => offer.teamId)
  ).size,
  aiExtensionOffers.length
);
pass("Each AI organization receives one negotiation per round");

assert.ok(aiExtensionOffers.every(
  offer => offer.startSeason > aiExtensionWorld.season
));
pass("AI extensions begin in future seasons");

assert.deepEqual(
  aiExtensionResult.universe.teams,
  aiExtensionWorld.teams
);
pass("AI extensions preserve current payroll");

assert.deepEqual(
  aiExtensionResult.universe.players,
  aiExtensionWorld.players
);
pass("AI extensions preserve existing player contracts");

const aiNoBudget = structuredClone(aiExtensionWorld);

for (const team of aiNoBudget.teams) {
  team.payrollBudgetMillions = team.payrollMillions;
}

assert.equal(
  runAIContractExtensions(
    aiNoBudget,
    extensionTeamId,
    aiExtensionProjections
  ).offers,
  0
);
pass("AI respects exhausted ownership budgets");

const aiUnknownPayroll =
  structuredClone(aiExtensionWorld);

for (const team of aiUnknownPayroll.teams) {
  team.payrollKnown = false;
}

assert.equal(
  runAIContractExtensions(
    aiUnknownPayroll,
    extensionTeamId,
    aiExtensionProjections
  ).offers,
  0
);
pass("Unknown payroll prevents speculative commitments");

assert.equal(
  runAIContractExtensions(
    aiExtensionWorld,
    extensionTeamId,
    []
  ).offers,
  0
);
pass("AI requires valid performance projections");

assert.equal(
  runAIContractExtensions(
    aiExtensionWorld,
    extensionTeamId,
    aiExtensionProjections.map(entry => ({
      ...entry,
      projectedWar: 0.5,
    }))
  ).offers,
  0
);
pass("Low-value players excluded from AI extension targets");

const aiOlderWorld =
  structuredClone(aiExtensionWorld);

for (const player of aiOlderWorld.players) {
  player.age = 36;
}

assert.equal(
  runAIContractExtensions(
    aiOlderWorld,
    extensionTeamId,
    aiExtensionProjections
  ).offers,
  0
);
pass("AI prioritizes younger extension candidates");

const aiOffDay = structuredClone(aiExtensionWorld);
aiOffDay.currentDate = "2027-06-09";

assert.equal(
  runAIContractExtensions(
    aiOffDay,
    extensionTeamId,
    aiExtensionProjections
  ).offers,
  0
);
pass("AI negotiations respect scheduled extension rounds");

const aiRepeatResult = runAIContractExtensions(
  aiExtensionResult.universe,
  extensionTeamId,
  aiExtensionProjections
);

assert.ok(
  aiRepeatResult.universe.contractExtensionOffers!
    .every((offer, index, offers) =>
      offers.findIndex(
        entry => entry.playerId === offer.playerId
      ) === index
    )
);
pass("Repeat rounds prevent duplicate player negotiations");

assert.equal(
  runAIContractExtensions(
    aiExtensionWorld,
    extensionTeamId,
    aiExtensionProjections,
    0
  ).offers,
  0
);
pass("AI extension rounds support disabled offer limits");

assert.throws(() =>
  runAIContractExtensions(
    aiExtensionWorld,
    extensionTeamId,
    aiExtensionProjections,
    -1
  )
);
pass("Invalid AI offer limit rejected");

assert.deepEqual(
  aiExtensionWorld,
  aiExtensionSnapshot
);
pass("AI extension processing preserves original universe");

console.log();
console.log("AI CONTRACT EXTENSIONS: PASS");
